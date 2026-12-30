package com.nchu.learningplatform.controller;

import com.nchu.learningplatform.dto.RecommendedPage;
import com.nchu.learningplatform.service.ChapterAccess;
import com.nchu.learningplatform.service.RecommendationService;
import java.util.Map;
import java.util.List;
import com.nchu.learningplatform.service.CourseRanking.Scores;
import java.util.NoSuchElementException;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api")
@RequiredArgsConstructor
public class RecommendationController {
    private final ChapterAccess access;
    private final RecommendationService recommendations;

    public record Action(long courseId, String type) {}

    @GetMapping("/users/me/recommendations")
    public RecommendedPage page(@RequestHeader(value="Authorization", required=false) String token,
                                @RequestParam(required=false) String batchId,
                                @RequestParam(defaultValue="1") int page, @RequestParam(defaultValue="5") int size) {
        return recommendations.page(access.signedIn(token), batchId, page, size);
    }

    @GetMapping("/recommendations/{batchId}/comparison")
    public Map<String, List<Scores>> comparison(@RequestHeader(value="Authorization", required=false) String token,
                                                @PathVariable String batchId) {
        return recommendations.compare(access.signedIn(token), batchId);
    }

    @PostMapping("/recommendations/{batchId}/events")
    public void event(@RequestHeader(value="Authorization", required=false) String token,
                      @PathVariable String batchId, @RequestBody Action action) {
        recommendations.record(access.signedIn(token), batchId, action.courseId(), action.type());
    }

    @ExceptionHandler({SecurityException.class, NoSuchElementException.class, IllegalArgumentException.class})
    ResponseEntity<?> error(RuntimeException e) {
        int code = e instanceof SecurityException ? 403 : e instanceof NoSuchElementException ? 404 : 400;
        return ResponseEntity.status(code).body(Map.of("message", e.getMessage()));
    }
}
