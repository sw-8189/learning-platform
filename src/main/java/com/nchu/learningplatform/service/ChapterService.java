package com.nchu.learningplatform.service;

import com.nchu.learningplatform.dto.ChapterForm;
import com.nchu.learningplatform.dto.ChapterSummary;
import com.nchu.learningplatform.dto.LessonView;
import com.nchu.learningplatform.dto.StudyCheckpoint;
import com.nchu.learningplatform.entity.CourseChapter;
import com.nchu.learningplatform.mapper.ChapterMapper;
import com.nchu.learningplatform.mapper.KnowledgeMapper;
import org.springframework.context.ApplicationEventPublisher;
import com.nchu.learningplatform.mapper.ProfileMapper;
import java.util.UUID;
import java.net.URI;
import java.util.List;
import java.util.NoSuchElementException;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class ChapterService {

    private final ChapterMapper chapters;
    private final ProfileMapper activity;
    private final KnowledgeMapper knowledge;
    private final ApplicationEventPublisher events;

    public List<CourseChapter> list(long courseId) {
        return chapters.list(courseId);
    }

    public List<ChapterSummary> outline(long courseId) {
        return chapters.outline(courseId);
    }

    // 串行化同一课程的目录编辑，排序时保留章节主键和学员进度。
    private List<CourseChapter> lockDirectory(long courseId) {
        if (chapters.lockCourse(courseId) == null) throw new NoSuchElementException("课程不存在");
        return chapters.list(courseId);
    }

    private CourseChapter requireChapter(List<CourseChapter> directory, long id) {
        return directory
            .stream()
            .filter(c -> c.getId() == id)
            .findFirst()
            .orElseThrow(() -> new NoSuchElementException("本课程中没有该章节"));
    }

    @Transactional
    public CourseChapter save(long courseId, Long id, ChapterForm form) {
        var directory = lockDirectory(courseId);
        CourseChapter chapter = id == null ? new CourseChapter() : requireChapter(directory, id);
        String title = clean(form.title());
        String content = clean(form.content());
        String video = link(form.videoUrl());
        String material = link(form.materialUrl());
        if (title.isEmpty() || title.length() > 120) throw new IllegalArgumentException("请输入 1 至 120 字的章节标题");
        if (content.length() > 50000) throw new IllegalArgumentException("讲义不能超过 50000 字");
        if (form.published() && content.isEmpty() && video.isEmpty() && material.isEmpty()) {
            throw new IllegalArgumentException("发布前请添加讲义、视频或课件");
        }
        chapter.setCourseId(courseId);
        chapter.setTitle(title);
        boolean changed = id == null || !content.equals(chapter.getContent()) || form.published() != chapter.isPublished();
        if (id != null && !content.equals(chapter.getContent())) {
            chapter.setContentVersion(chapter.getContentVersion() + 1);
        }
        chapter.setContent(content);
        chapter.setVideoUrl(video);
        chapter.setMaterialUrl(material);
        chapter.setPublished(form.published());
        if (id == null) {
            chapter.setSortOrder(directory.size() + 1);
            chapters.insert(chapter);
        } else {
            chapters.update(chapter);
        }
        if (changed) {
            if (id != null) knowledge.clear(id);
            if (chapter.isPublished() && !content.isEmpty()) {
                events.publishEvent(new KnowledgeIndex.Changed(courseId, chapter.getId()));
            }
        }
        return chapter;
    }

    private String clean(String value) {
        return value == null ? "" : value.strip();
    }

    private String link(String value) {
        String url = clean(value);
        if (url.isEmpty()) return url;
        URI uri;
        try {
            uri = URI.create(url);
        } catch (IllegalArgumentException ex) {
            throw new IllegalArgumentException("链接格式不正确");
        }
        if (
            url.length() > 2048 ||
            uri.getHost() == null ||
            uri.getUserInfo() != null ||
            !("https".equalsIgnoreCase(uri.getScheme()) || "http".equalsIgnoreCase(uri.getScheme()))
        ) {
            throw new IllegalArgumentException("请输入有效的 HTTP 或 HTTPS 链接");
        }
        return url;
    }

    @Transactional
    public void move(long courseId, long id, int position) {
        var directory = lockDirectory(courseId);
        if (position < 1 || position > directory.size()) throw new IllegalArgumentException("章节位置无效");
        var item = requireChapter(directory, id);
        directory.remove(item);
        directory.add(position - 1, item);
        renumber(directory);
    }

    @Transactional
    public void delete(long courseId, long id) {
        var directory = lockDirectory(courseId);
        directory.remove(requireChapter(directory, id));
        chapters.delete(id);
        renumber(directory);
    }

    private void renumber(List<CourseChapter> directory) {
        for (int i = 0; i < directory.size(); i++) {
            var chapter = directory.get(i);
            if (chapter.getSortOrder() != i + 1) chapters.move(chapter.getId(), i + 1);
        }
    }

    public List<LessonView> classroom(long courseId, long userId) {
        if (!chapters.enrolled(courseId, userId)) throw new SecurityException("请先加入课程");
        return chapters.lessons(courseId, userId);
    }

    @Transactional
    public void record(long courseId, long id, long userId, StudyCheckpoint point) {
        if (
            point.videoSeconds() < 0 ||
            point.readPercent() < 0 ||
            point.readPercent() > 100 ||
            point.elapsedSeconds() < 0 ||
            point.elapsedSeconds() > 60
        ) {
            throw new IllegalArgumentException("学习进度参数无效");
        }
        if (point.completed() != null) chapters.lockCourse(courseId);
        if (!chapters.available(courseId, id, userId)) throw new SecurityException("章节已下架或尚未加入该课程");
        String key = point.eventKey() == null ? UUID.randomUUID().toString() : point.eventKey();
        if (!key.matches("[a-zA-Z0-9_-]{8,64}")) throw new IllegalArgumentException("无效的进度编号");
        key = id + ":" + key;
        // Reserve the incremental study event before adding seconds. A retried checkpoint is a no-op.
        if (point.elapsedSeconds() > 0 && activity.record(userId, courseId, id, "study",
            point.elapsedSeconds(), "study:" + key, null) == 0) return;
        if (point.started()) activity.record(userId, courseId, id, "start", 1, "start:" + key, null);
        if (point.completed() != null) {
            boolean wasDone = Boolean.TRUE.equals(activity.completed(userId, id));
            if (wasDone != point.completed() && activity.record(userId, courseId, id,
                point.completed() ? "complete" : "undo", 1, "completion:" + key, null) == 0) return;
        }
        // MySQL 对重复且无变化的更新也可能返回 0。
        if (chapters.saveProgress(courseId, id, userId, point) == 0 && !chapters.available(courseId, id, userId)) {
            throw new SecurityException("章节已下架或尚未加入该课程");
        }
    }
}
