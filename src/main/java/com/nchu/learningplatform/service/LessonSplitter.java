package com.nchu.learningplatform.service;

import com.nchu.learningplatform.entity.CourseChapter;
import com.nchu.learningplatform.entity.KnowledgeChunk;
import java.util.ArrayList;
import java.util.List;
import java.util.regex.Pattern;

final class LessonSplitter {
    // Offsets use UTF-16, matching String.slice in the reader. Never split inside a code example.
    private static final Pattern BOUNDARY = Pattern.compile("(?m)^(```|## )|\\r?\\n(?:[ \\t]*\\r?\\n)+");

    static List<KnowledgeChunk> split(CourseChapter chapter) {
        String text = chapter.getContent();
        var chunks = new ArrayList<KnowledgeChunk>();
        var boundaries = BOUNDARY.matcher(text);
        boolean code = false;
        int start = 0;
        while (boundaries.find()) {
            if ("```".equals(boundaries.group(1))) {
                code = !code;
                continue;
            }
            if (code) continue;
            int end = boundaries.start();
            if (boundaries.group(1) == null) {
                if (end - start < 420 || text.startsWith("```", boundaries.end())) continue;
                if (text.substring(start, end).stripTrailing().endsWith("```")) continue;
            }
            append(chunks, chapter, start, end);
            start = boundaries.group(1) != null ? end : boundaries.end();
        }
        append(chunks, chapter, start, text.length());
        return chunks;
    }

    private static void append(List<KnowledgeChunk> result, CourseChapter chapter, int start, int end) {
        String body = chapter.getContent().substring(start, end);
        if (body.isBlank()) return;
        var chunk = new KnowledgeChunk();
        chunk.setChapterId(chapter.getId());
        chunk.setContentVersion(chapter.getContentVersion());
        chunk.setSourceHash(chapter.getContentHash());
        chunk.setOrdinal(result.size() + 1);
        chunk.setSourceAnchor(start + body.length() - body.stripLeading().length());
        chunk.setBody(body.strip());
        chunk.setEncoderVersion(LocalEncoder.VERSION);
        result.add(chunk);
    }
}
