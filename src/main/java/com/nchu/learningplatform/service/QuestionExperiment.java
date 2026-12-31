package com.nchu.learningplatform.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.nchu.learningplatform.dto.KnowledgeHit;
import com.nchu.learningplatform.entity.CourseChapter;
import com.nchu.learningplatform.entity.KnowledgeChunk;
import java.io.IOException;
import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Service;

@Service
@RequiredArgsConstructor
public class QuestionExperiment {
    private final ObjectMapper json;
    private final LocalEncoder encoder;
    private final KnowledgeSearch retrieval;
    private final TutorClient model;
    @Value("${app.research.qa-cloud:false}") private boolean allowCloud;
    private final Map<Long,List<KnowledgeChunk>> index = new ConcurrentHashMap<>();
    private volatile Bank bank;

    public record Question(String id, long courseId, String course, String question, String chapter,
                           String section, String reference) {}
    public record Manifest(String version, String fingerprint, String encoder, String model, String parameters, boolean enabled,
                           List<Question> questions) {}
    public record Arm(String status, String answer, List<KnowledgeHit> sources, long millis, int calls) {}
    public record Result(String id, String fingerprint, String model, Arm direct, Arm rag) {}
    private record Bank(String fingerprint, List<Question> questions, Map<Long,List<KnowledgeChunk>> corpus) {}

    public Manifest manifest() {
        var data = data();
        return new Manifest("questions-v1/rrf-v1", data.fingerprint, LocalEncoder.VERSION, model.version(),
            "temperature=0.1;max_tokens=900;keyword>=0.45;cosine>=0.56;rrf=10;floor=0.51;k=3",
            allowCloud && model.ready(), data.questions);
    }

    private synchronized Bank data() {
        if (bank != null) return bank;
        try {
            var digest = MessageDigest.getInstance("SHA-256");
            byte[] raw = resource("research/questions-v1.json");
            digest.update(raw);
            List<Question> questions = Arrays.asList(json.readValue(raw, Question[].class));
            Map<Long,List<KnowledgeChunk>> corpus = new HashMap<>();
            byte[] manifest = resource("lessons/core.json");
            digest.update(manifest);
            long chapterId = 0;
            for (var course : json.readTree(manifest)) {
                long courseId = course.path("courseId").asLong();
                List<KnowledgeChunk> chunks = new ArrayList<>();
                for (var chapter : course.path("chapters")) {
                    var c = new CourseChapter();
                    c.setId(++chapterId);
                    c.setCourseId(courseId);
                    c.setTitle(chapter.path("title").asText());
                    String text = new String(resource("lessons/" + chapter.path("file").asText()),
                        StandardCharsets.UTF_8).replace("\r\n","\n").strip();
                    digest.update(text.getBytes(StandardCharsets.UTF_8));
                    c.setContent(text);
                    for (var chunk : LessonSplitter.split(c)) {
                        chunk.setId(chapterId * 1000 + chunk.getOrdinal());
                        chunk.setTitle(c.getTitle());
                        chunks.add(chunk);
                    }
                }
                corpus.put(courseId, chunks);
            }
            bank = new Bank(HexFormat.of().formatHex(digest.digest()), questions, corpus);
            return bank;
        } catch (IOException | NoSuchAlgorithmException ex) {
            throw new IllegalStateException("评测资料加载失败");
        }
    }

    private byte[] resource(String path) throws IOException {
        try (var stream = new ClassPathResource(path).getInputStream()) {
            return stream.readAllBytes();
        }
    }

    private List<KnowledgeChunk> encode(long courseId) {
        var chunks = data().corpus.get(courseId);
        float[][] vectors = encoder.encode(chunks.stream().map(KnowledgeChunk::getBody).toList());
        for (int i = 0; i < chunks.size(); i++) {
            var bytes = ByteBuffer.allocate(Float.BYTES * vectors[i].length);
            bytes.asFloatBuffer().put(vectors[i]);
            chunks.get(i).setEmbedding(bytes.array());
        }
        return chunks;
    }

    public Result evaluate(String id) {
        if (!allowCloud || !model.ready()) throw new IllegalStateException("问答实验未启用云端调用");
        var data = data();
        var q = data.questions.stream().filter(row -> row.id.equals(id)).findFirst()
            .orElseThrow(() -> new IllegalArgumentException("评测题号无效"));
        Arm direct = arm(q, false);
        Arm rag = arm(q, true);
        return new Result(id, data.fingerprint, model.version(), direct, rag);
    }

    private Arm arm(Question q, boolean rag) {
        long start = System.nanoTime();
        int calls = 0;
        List<KnowledgeHit> sources = List.of();
        String answer = null;
        String state;
        try {
            if (rag) {
                var chunks = index.computeIfAbsent(q.courseId, this::encode);
                sources = retrieval.rank(q.question, "hybrid", chunks).stream().map(KnowledgeHit::from).toList();
            }
            if (!rag || !sources.isEmpty()) {
                calls++;
                answer = model.evaluate(q.question, sources);
            }
            state = answer == null ? "REFUSED" : "ANSWERED";
        } catch (InterruptedException ex) {
            Thread.currentThread().interrupt();
            state = "FAILED";
        } catch (IOException | RuntimeException ex) {
            state = "FAILED";
        }
        return new Arm(state, answer, sources, (System.nanoTime() - start) / 1_000_000, calls);
    }
}
