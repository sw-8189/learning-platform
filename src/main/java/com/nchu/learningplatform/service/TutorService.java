package com.nchu.learningplatform.service;

import com.nchu.learningplatform.dto.KnowledgeHit;
import com.nchu.learningplatform.dto.KnowledgeQuery;
import com.nchu.learningplatform.dto.TutorReply;
import com.nchu.learningplatform.mapper.ChapterMapper;
import com.nchu.learningplatform.mapper.TutorMapper;
import java.io.IOException;
import java.util.List;
import java.util.NoSuchElementException;
import java.util.UUID;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

@Service
@RequiredArgsConstructor
public class TutorService {
    private final ChapterAccess access;
    private final ChapterMapper chapters;
    private final KnowledgeSearch search;
    private final TutorClient client;
    private final TutorMapper requests;
    private final ProfileService profiles;

    public TutorReply ask(String token, long course, long chapter, String question, boolean allowCloud) {
        long user = access.signedIn(token);
        var consent = profiles.consent(user, false);
        long start = System.nanoTime();
        var hits = search.search(course, chapter, user, new KnowledgeQuery(question, "hybrid"));
        String answer = null;
        String status = hits.isEmpty() ? "UNCOVERED" : "LOCAL_ONLY";
        String model = null;
        if (!hits.isEmpty() && allowCloud && client.ready()) {
            verify(token, user, course, chapter, hits);
            model = client.version();
            try {
                answer = client.answer(question.strip(), hits);
                status = answer == null ? "UNCOVERED" : "ANSWERED";
                if (answer == null) hits = List.of();
            } catch (InterruptedException ex) {
                Thread.currentThread().interrupt();
                status = "UNAVAILABLE";
            } catch (IOException | RuntimeException ex) {
                status = "UNAVAILABLE";
            }
        }
        verify(token, user, course, chapter, hits);
        String id = UUID.randomUUID().toString();
        String refs = hits.stream().map(h -> h.chunkId() + ":" + h.contentVersion()).collect(Collectors.joining(","));
        requests.save(id, user, chapter, status, model, LocalEncoder.VERSION + ":rrf-v1", refs,
            (System.nanoTime() - start) / 1_000_000);
        profiles.analyze(user, id, question, consent);
        return new TutorReply(id, status, answer, hits);
    }

    private void verify(String token, long user, long course, long chapter, List<KnowledgeHit> hits) {
        if (access.signedIn(token) != user || !chapters.available(course, chapter, user)) {
            throw new SecurityException("本章已不可访问");
        }
        for (var hit : hits) search.citation(course, hit.chunkId(), user);
    }

    public void feedback(String token, String id, Boolean helpful) {
        long user = access.signedIn(token);
        if (helpful == null) throw new IllegalArgumentException("请选择评价");
        if (!requests.owns(id, user)) throw new NoSuchElementException("未找到可评价的回答");
        requests.rate(id, user, helpful);
    }
}
