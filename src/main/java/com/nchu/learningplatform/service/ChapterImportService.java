package com.nchu.learningplatform.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.nchu.learningplatform.entity.CourseChapter;
import com.nchu.learningplatform.mapper.ChapterMapper;
import java.io.IOException;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.core.annotation.Order;
import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** 旧版大纲没有稳定主键。仅在首次迁移时解析，后续以章节表为准。 */
@Service
@Order(1)
@RequiredArgsConstructor
@Slf4j
public class ChapterImportService implements ApplicationRunner {

    private final ChapterMapper chapters;
    private final ObjectMapper json;

    @Override
    @Transactional
    public void run(ApplicationArguments args) throws IOException {
        JsonNode notes;
        try (var stream = new ClassPathResource("lessons/notes.json").getInputStream()) {
            notes = json.readTree(stream);
        }
        for (var course : chapters.pendingOutlines()) {
            JsonNode outline;
            try {
                String raw = course.getCourseOutline().strip();
                if (raw.startsWith("[") || raw.startsWith("{")) {
                    outline = json.readTree(raw);
                } else {
                    var lines = json.createArrayNode();
                    raw.lines()
                        .map(String::strip)
                        .filter(line -> !line.isEmpty())
                        .forEach(line -> lines.addObject().put("title", line));
                    outline = lines;
                }
            } catch (com.fasterxml.jackson.core.JsonProcessingException ex) {
                log.warn("跳过无法解析的大纲，课程编号：{}", course.getId());
                continue;
            }
            if (
                !outline.isArray() ||
                chapters.markImported(course.getId()) == 0 ||
                !chapters.list(course.getId()).isEmpty()
            ) continue;
            int position = 0;
            for (var section : outline) {
                String title = section
                    .path("title")
                    .asText("")
                    .replaceFirst("^第[一二三四五六七八九十百0-9]+章[：:]\\s*", "")
                    .strip();
                if (title.isEmpty() || title.length() > 120) continue;
                CourseChapter chapter = new CourseChapter();
                chapter.setCourseId(course.getId());
                chapter.setTitle(title);
                chapter.setSortOrder(++position);
                String text = section.path("content").asText(notes.path(course.getTitle()).path(title).asText(""));
                StringBuilder content = new StringBuilder(text);
                if (section.path("lessons").isArray() && !section.path("lessons").isEmpty()) {
                    if (!text.isEmpty()) content.append("\n\n");
                    content.append("本章学习清单");
                    for (var lesson : section.get("lessons")) {
                        String topic = lesson.path("title").asText("").strip();
                        if (topic.isEmpty()) continue;
                        content.append("\n• ").append(topic);
                        String duration = lesson.path("duration").asText("");
                        if (!duration.isBlank()) content.append("（").append(duration).append("）");
                    }
                }
                chapter.setContent(content.toString());
                chapter.setPublished(!chapter.getContent().isEmpty());
                chapters.insert(chapter);
            }
        }
    }
}
