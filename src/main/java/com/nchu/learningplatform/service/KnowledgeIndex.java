package com.nchu.learningplatform.service;

import com.nchu.learningplatform.dto.KnowledgeStatus;
import com.nchu.learningplatform.entity.CourseChapter;
import com.nchu.learningplatform.mapper.ChapterMapper;
import com.nchu.learningplatform.mapper.KnowledgeMapper;
import java.nio.ByteBuffer;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.event.TransactionalEventListener;
import org.springframework.transaction.support.TransactionTemplate;

@Slf4j
@Service
@Order(3)
public class KnowledgeIndex implements ApplicationRunner {
    public record Changed(long courseId, long chapterId) {}

    private final ChapterMapper chapters;
    private final KnowledgeMapper knowledge;
    private final LocalEncoder encoder;
    private final TransactionTemplate write;
    private final Map<Long, String> failures = new ConcurrentHashMap<>();

    @Value("${app.knowledge.enabled:true}")
    private boolean enabled;
    @Value("${app.knowledge.courses:1,2,4,5,11}")
    private List<Long> courses;

    public KnowledgeIndex(ChapterMapper chapters, KnowledgeMapper knowledge, LocalEncoder encoder,
                          PlatformTransactionManager manager) {
        this.chapters = chapters;
        this.knowledge = knowledge;
        this.encoder = encoder;
        write = new TransactionTemplate(manager);
        write.setPropagationBehavior(TransactionDefinition.PROPAGATION_REQUIRES_NEW);
    }

    public boolean supports(long courseId) {
        return enabled && courses.contains(courseId);
    }

    @Override
    public void run(ApplicationArguments args) {
        if (enabled) for (var course : courses) rebuild(course, null);
    }

    @TransactionalEventListener
    public void published(Changed event) {
        if (supports(event.courseId())) rebuild(event.courseId(), event.chapterId());
    }

    public List<KnowledgeStatus> status(long courseId) {
        return chapters.list(courseId).stream().map(c -> {
            int count = knowledge.count(c.getId(), LocalEncoder.VERSION);
            String error = failures.getOrDefault(c.getId(), "");
            String state = !c.isPublished() ? "草稿" : c.getContent().isBlank() ? "无讲义" :
                count > 0 ? "已索引" : error.isEmpty() ? "待索引" : "失败";
            return new KnowledgeStatus(c.getId(), c.getContentVersion(), count, state, state.equals("失败") ? error : "");
        }).toList();
    }

    public void rebuild(long courseId, Long chapterId) {
        var directory = chapters.list(courseId);
        if (chapterId != null && directory.stream().noneMatch(c -> chapterId.equals(c.getId()))) {
            throw new NoSuchElementException("本课程中没有该章节");
        }
        for (var c : directory) {
            if (chapterId != null && !chapterId.equals(c.getId())) continue;
            if (!c.isPublished() || c.getContent().isBlank() || knowledge.count(c.getId(), LocalEncoder.VERSION) > 0) continue;
            try {
                index(c);
                failures.remove(c.getId());
            } catch (RuntimeException ex) {
                String reason = ex instanceof IllegalStateException ? "请检查本地编码环境与模型缓存" : "索引写入失败";
                failures.put(c.getId(), reason);
                log.warn("章节 {} 索引失败：{}", c.getId(), reason);
            }
        }
    }

    private void index(CourseChapter chapter) {
        var chunks = LessonSplitter.split(chapter);
        var embeddings = encoder.encode(chunks.stream().map(k -> k.getBody()).toList());
        for (int i = 0; i < chunks.size(); i++) {
            var bytes = ByteBuffer.allocate(embeddings[i].length * Float.BYTES);
            bytes.asFloatBuffer().put(embeddings[i]);
            chunks.get(i).setEmbedding(bytes.array());
        }
        // Encode without holding course locks. Recheck after locking before replacing the whole chapter.
        write.executeWithoutResult(tx -> {
            if (chapters.lockCourse(chapter.getCourseId()) == null) return;
            var current = chapters.list(chapter.getCourseId()).stream()
                .anyMatch(c -> c.getId().equals(chapter.getId()) && c.isPublished()
                    && c.getContentVersion() == chapter.getContentVersion()
                    && c.getContentHash().equals(chapter.getContentHash()));
            if (!current || knowledge.count(chapter.getId(), LocalEncoder.VERSION) > 0) return;
            knowledge.clear(chapter.getId());
            knowledge.insert(chunks);
        });
    }
}
