package com.nchu.learningplatform.controller;

import com.nchu.learningplatform.dto.KnowledgeHit;
import com.nchu.learningplatform.dto.KnowledgeQuery;
import com.nchu.learningplatform.dto.KnowledgeStatus;
import com.nchu.learningplatform.service.ChapterAccess;
import com.nchu.learningplatform.service.KnowledgeIndex;
import com.nchu.learningplatform.service.KnowledgeSearch;
import com.nchu.learningplatform.dto.TutorReply;
import com.nchu.learningplatform.service.TutorClient;
import com.nchu.learningplatform.service.TutorService;
import java.util.List;
import java.util.Map;
import java.util.NoSuchElementException;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api")
@RequiredArgsConstructor
public class KnowledgeController {
    private final ChapterAccess access;
    private final KnowledgeIndex index;
    private final KnowledgeSearch search;
    private final TutorService tutor;
    private final TutorClient client;

    public record Question(String question, boolean allowCloud) {}
    public record Feedback(Boolean helpful) {}

    @PostMapping("/courses/{courseId}/chapters/{chapterId}/questions")
    public TutorReply ask(@RequestHeader(value = "Authorization", required = false) String token,
                          @PathVariable long courseId, @PathVariable long chapterId, @RequestBody Question body) {
        checkCourse(courseId);
        return tutor.ask(token, courseId, chapterId, body.question(), body.allowCloud());
    }

    @PutMapping("/tutor/requests/{id}/feedback")
    public Map<String, Boolean> feedback(@RequestHeader(value = "Authorization", required = false) String token,
                                         @PathVariable String id, @RequestBody Feedback body) {
        tutor.feedback(token, id, body.helpful());
        return Map.of("saved", true);
    }

    private void checkCourse(long courseId) {
        if (!index.supports(courseId)) throw new NoSuchElementException("本课程未开启知识库");
    }

    @GetMapping("/admin/courses/{courseId}/knowledge")
    public List<KnowledgeStatus> status(@RequestHeader(value = "Authorization", required = false) String token,
                                        @PathVariable long courseId) {
        access.requireAdmin(token);
        checkCourse(courseId);
        return index.status(courseId);
    }

    @PostMapping("/admin/courses/{courseId}/knowledge/reindex")
    public List<KnowledgeStatus> rebuild(@RequestHeader(value = "Authorization", required = false) String token,
                                         @PathVariable long courseId, @RequestParam(required = false) Long chapterId) {
        access.requireAdmin(token);
        checkCourse(courseId);
        index.rebuild(courseId, chapterId);
        return index.status(courseId);
    }

    @GetMapping("/courses/{courseId}/knowledge")
    public Map<String, Boolean> enabled(@PathVariable long courseId) {
        return Map.of("enabled", index.supports(courseId), "cloud", client.ready());
    }

    @PostMapping("/courses/{courseId}/chapters/{chapterId}/search")
    public List<KnowledgeHit> search(@RequestHeader(value = "Authorization", required = false) String token,
                                     @PathVariable long courseId, @PathVariable long chapterId,
                                     @RequestBody KnowledgeQuery query) {
        checkCourse(courseId);
        return search.search(courseId, chapterId, access.signedIn(token), query);
    }

    @GetMapping("/courses/{courseId}/citations/{chunkId}")
    public KnowledgeHit citation(@RequestHeader(value = "Authorization", required = false) String token,
                                 @PathVariable long courseId, @PathVariable long chunkId) {
        checkCourse(courseId);
        return search.citation(courseId, chunkId, access.signedIn(token));
    }

    @ExceptionHandler({ IllegalArgumentException.class, NoSuchElementException.class, SecurityException.class,
        IllegalStateException.class })
    ResponseEntity<?> error(RuntimeException e) {
        int status = e instanceof SecurityException ? 403 : e instanceof NoSuchElementException ? 404 :
            e instanceof IllegalStateException ? 503 : 400;
        return ResponseEntity.status(status).body(Map.of("message", e.getMessage()));
    }
}
