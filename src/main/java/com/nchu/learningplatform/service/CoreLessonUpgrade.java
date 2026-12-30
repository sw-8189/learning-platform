package com.nchu.learningplatform.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.nchu.learningplatform.entity.CourseChapter;
import com.nchu.learningplatform.mapper.ChapterMapper;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.core.annotation.Order;
import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** 只升级可证明仍是原始示例的章节，不重新导入目录，也不更改选课与进度。 */
@Service
@Order(2)
@RequiredArgsConstructor
@Slf4j
public class CoreLessonUpgrade implements ApplicationRunner {

    private final ChapterMapper chapters;
    private final ObjectMapper json;

    @Value("${app.lessons.preview-only:false}")
    private boolean previewOnly;

    private record CoursePack(long courseId, String title, List<Lesson> chapters) {}

    private record Lesson(String title, String file, List<String> previous) {
        String body() throws IOException {
            String text = new ClassPathResource("lessons/" + file)
                .getContentAsString(StandardCharsets.UTF_8)
                .replace("\r\n", "\n")
                .strip();
            if (text.isBlank() || text.length() > 50000) throw new IOException("讲义内容或长度异常：" + file);
            return text;
        }
    }

    @Override
    @Transactional(rollbackFor = IOException.class)
    public void run(ApplicationArguments args) throws IOException {
        CoursePack[] packs;
        try (var in = new ClassPathResource("lessons/core.json").getInputStream()) {
            packs = json.readValue(in, CoursePack[].class);
        }
        for (var pack : packs) upgrade(pack);
    }

    private void upgrade(CoursePack pack) throws IOException {
        if (!pack.title().equals(chapters.importedCourseTitle(pack.courseId()))) {
            log.warn("讲义复核：课程 {} 未导入、已删除或标题已改，保持原状", pack.courseId());
            return;
        }
        var byTitle = chapters.list(pack.courseId()).stream().collect(Collectors.groupingBy(CourseChapter::getTitle));
        int changed = 0;
        int current = 0;
        for (var lesson : pack.chapters()) {
            var matches = byTitle.getOrDefault(lesson.title(), List.of());
            if (matches.size() != 1) {
                log.warn("讲义复核：课程 {} 的 {} 缺失或重名，跳过", pack.courseId(), lesson.title());
                continue;
            }
            var chapter = matches.get(0);
            String body = lesson.body();
            if (body.equals(chapter.getContent())) {
                current++;
                continue;
            }
            if (
                !chapter.isPublished() ||
                chapter.getContentVersion() != 1 ||
                !lesson.previous().contains(chapter.getContentHash())
            ) {
                log.warn("讲义复核：课程 {} 章节 {} 为草稿或内容已修改，保留原文", pack.courseId(), chapter.getId());
                continue;
            }
            // 更新条件再次核对原文摘要、版本和发布状态，防止预检后覆盖新编辑。
            if (previewOnly) {
                log.info("讲义预检：课程 {} 章节 {} 可升级", pack.courseId(), chapter.getId());
            } else if (chapters.upgradeLesson(chapter, body) != 1) {
                log.warn("讲义复核：课程 {} 章节 {} 在升级期间发生变化，跳过", pack.courseId(), chapter.getId());
                continue;
            }
            changed++;
        }
        log.info(
            "课程 {} 讲义：{} {} 章，已是当前版本 {} 章，待复核 {} 章",
            pack.courseId(),
            previewOnly ? "可升级" : "更新",
            changed,
            current,
            pack.chapters().size() - changed - current
        );
    }
}
