package com.nchu.learningplatform.controller;

import com.nchu.learningplatform.mapper.TrialMapper;
import com.nchu.learningplatform.service.ChapterAccess;
import com.nchu.learningplatform.service.QuestionExperiment;
import com.nchu.learningplatform.service.RankingExperiment;
import java.util.Map;
import lombok.RequiredArgsConstructor;
import org.springframework.context.annotation.Profile;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@Profile("research")
@RestController
@RequestMapping("/api/research")
@RequiredArgsConstructor
public class ExperimentController {
    private final ChapterAccess access;
    private final RankingExperiment ranking;
    private final QuestionExperiment questions;
    private final TrialMapper trials;

    @PostMapping("/simulation")
    public RankingExperiment.Report simulate(@RequestHeader("Authorization") String token,
                                              @RequestBody RankingExperiment.Config config) {
        access.requireAdmin(token);
        return ranking.run(config);
    }

    @GetMapping("/questions")
    public QuestionExperiment.Manifest questions(@RequestHeader("Authorization") String token) {
        access.requireAdmin(token);
        return questions.manifest();
    }

    @PostMapping("/questions/{id}")
    public QuestionExperiment.Result evaluate(@RequestHeader("Authorization") String token, @PathVariable String id) {
        access.requireAdmin(token);
        return questions.evaluate(id);
    }

    @GetMapping("/summary")
    public Map<String, Object> summary(@RequestHeader("Authorization") String token) {
        access.requireAdmin(token);
        return Map.of("trials", trials.tally(), "tutor", trials.answers());
    }

    @ExceptionHandler({SecurityException.class, IllegalStateException.class, IllegalArgumentException.class})
    ResponseEntity<?> error(RuntimeException e) {
        return ResponseEntity.status(e instanceof SecurityException ? 403 : 400).body(Map.of("message", e.getMessage()));
    }
}
