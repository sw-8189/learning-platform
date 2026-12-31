package com.nchu.learningplatform.service;

import com.nchu.learningplatform.dto.KnowledgeHit;
import com.nchu.learningplatform.dto.KnowledgeQuery;
import com.nchu.learningplatform.entity.KnowledgeChunk;
import com.nchu.learningplatform.mapper.ChapterMapper;
import com.nchu.learningplatform.mapper.KnowledgeMapper;
import java.nio.ByteBuffer;
import java.util.*;
import java.util.regex.Pattern;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

@Service
@RequiredArgsConstructor
public class KnowledgeSearch {
    private final KnowledgeMapper knowledge;
    private final ChapterMapper chapters;
    private final LocalEncoder encoder;
    private static final Pattern WORD = Pattern.compile("[a-z0-9_]+|[\\p{IsHan}]+");
    private static final Pattern FILLER = Pattern.compile("请问|怎么|如何|为什么|什么|哪些|时候|可以|需要|应该|一个|使用|[呢吗的了是有在]");
    private static final double MIN_COSINE = 0.56;

    private static Set<String> terms(String text) {
        var tokens = new HashSet<String>();
        var words = WORD.matcher(FILLER.matcher(text.toLowerCase(Locale.ROOT)).replaceAll(" "));
        while (words.find()) {
            String word = words.group();
            if (word.charAt(0) < 128) tokens.add(word);
            else for (int i = 1; i < word.length(); i++) tokens.add(word.substring(i - 1, i + 1));
        }
        return tokens;
    }

    private static double lexical(Set<String> query, KnowledgeChunk k) {
        if (query.isEmpty()) return 0;
        Set<String> body = terms(k.getBody());
        Set<String> title = terms(k.getTitle() + " " + k.getBody().lines().findFirst().orElse(""));
        int matches = 0;
        int headings = 0;
        for (String word : query) {
            if (body.contains(word) || title.contains(word)) matches++;
            if (title.contains(word)) headings++;
        }
        return (matches + 0.25 * headings) / query.size();
    }

    private static double cosine(float[] query, byte[] bytes) {
        var vector = ByteBuffer.wrap(bytes).asFloatBuffer();
        double dot = 0;
        for (float value : query) dot += value * vector.get();
        return dot;
    }

    private static void fuse(Map<KnowledgeChunk, Double> scores, Map<KnowledgeChunk, Double> ranks) {
        var ordered = scores.entrySet().stream().sorted(Map.Entry.<KnowledgeChunk, Double>comparingByValue().reversed()).toList();
        for (int i = 0; i < ordered.size(); i++) {
            ranks.merge(ordered.get(i).getKey(), 1.0 / (10 + i + 1), Double::sum);
        }
    }

    public List<KnowledgeHit> search(long courseId, long chapterId, long userId, KnowledgeQuery request) {
        String question = request.question() == null ? "" : request.question().strip();
        String mode = request.mode() == null ? "hybrid" : request.mode();
        if (question.isBlank() || question.length() > 300 || !Set.of("keyword", "vector", "hybrid").contains(mode)) {
            throw new IllegalArgumentException("请输入 1 至 300 字的问题并选择检索方式");
        }
        if (!chapters.available(courseId, chapterId, userId)) throw new SecurityException("无权访问该章节");
        var candidates = knowledge.readable(courseId, userId, LocalEncoder.VERSION, null);
        return rank(question, mode, candidates).stream().map(k -> citation(courseId, k.getId(), userId)).toList();
    }

    // Research uses only the bundled original lessons; live candidates must pass readable() above.
    List<KnowledgeChunk> rank(String question, String mode, List<KnowledgeChunk> candidates) {
        if (candidates.isEmpty()) throw new IllegalStateException("本课程讲义索引暂不可用");
        var query = terms(question);
        float[] vector;
        try {
            vector = mode.equals("keyword") ? null : encoder.encode(List.of(question))[0];
        } catch (IllegalStateException ex) {
            throw new IllegalStateException("语义检索暂不可用，请稍后重试");
        }
        Map<KnowledgeChunk, Double> words = new LinkedHashMap<>(), semantic = new LinkedHashMap<>();
        for (var k : candidates) {
            double match = lexical(query, k);
            double similarity = vector == null ? 0 : cosine(vector, k.getEmbedding());
            if (!mode.equals("vector") && match >= 0.45) words.put(k, match);
            if (vector != null && similarity >= MIN_COSINE) semantic.put(k, similarity);
        }
        var ranks = new LinkedHashMap<KnowledgeChunk, Double>();
        fuse(words, ranks);
        fuse(semantic, ranks);
        // Suppress weak single-channel matches when both rankings agree on stronger evidence.
        double floor = ranks.values().stream().mapToDouble(Double::doubleValue).max().orElse(0) * 0.51;
        Set<String> seen = new HashSet<>();
        return ranks.entrySet().stream()
            .filter(e -> e.getValue() >= floor)
            .sorted(Map.Entry.<KnowledgeChunk, Double>comparingByValue().reversed())
            .map(Map.Entry::getKey).filter(k -> seen.add(k.getBody().replaceAll("\\s+", "")))
            .limit(3).toList();
    }

    public KnowledgeHit citation(long courseId, long chunkId, long userId) {
        if (!chapters.enrolled(courseId, userId)) throw new SecurityException("请先加入课程");
        return knowledge.readable(courseId, userId, LocalEncoder.VERSION, chunkId).stream()
            .findFirst().map(KnowledgeHit::from).orElseThrow(() -> new NoSuchElementException("原文已更新或下架，请重新检索"));
    }
}
