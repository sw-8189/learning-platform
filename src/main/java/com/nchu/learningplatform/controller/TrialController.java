package com.nchu.learningplatform.controller;

import com.nchu.learningplatform.service.BlindTrialService;
import com.nchu.learningplatform.service.ChapterAccess;
import com.nchu.learningplatform.service.ResearchAccess;
import java.util.Map;
import com.nchu.learningplatform.mapper.TrialMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/study-trials")
@RequiredArgsConstructor
public class TrialController {
    private final ChapterAccess access;
    private final ResearchAccess research;
    private final BlindTrialService trials;
    private final TrialMapper data;

    public record Citation(Boolean supported) {}

    @PutMapping("/citations/{id}")
    public Map<String, Boolean> citation(@RequestHeader("Authorization") String token, @PathVariable String id,
                         @RequestBody Citation feedback) {
        long user = access.signedIn(token);
        research.requireParticipant(user);
        if (feedback.supported() == null) throw new IllegalArgumentException("请选择一项");
        data.citation(user, id, feedback.supported());
        if (!data.hasCitation(user, id)) throw new IllegalStateException("当前体验已结束");
        return Map.of("saved", true);
    }

    public record Choice(String choice) {}
    public record Feedback(Integer rating, String suggestion) {}

    @GetMapping("/workspace")
    public boolean workspace(@RequestHeader("Authorization") String token) {
        access.requireAdmin(token);
        return research.enabled();
    }

    @GetMapping("/eligible")
    public boolean eligible(@RequestHeader("Authorization") String token) {
        return research.participant(access.signedIn(token));
    }

    @GetMapping
    public BlindTrialService.View current(@RequestHeader("Authorization") String token) {
        return trials.open(access.signedIn(token), false, false);
    }

    @PostMapping
    public BlindTrialService.View open(@RequestHeader("Authorization") String token,
                                       @RequestParam(defaultValue="false") boolean pair) {
        return trials.open(access.signedIn(token), !pair, pair);
    }

    @PutMapping("/{code}/choice")
    public BlindTrialService.View choose(@RequestHeader("Authorization") String token, @PathVariable String code,
                                         @RequestBody Choice input) {
        if (input.choice() == null) throw new IllegalArgumentException("请选择一项");
        return trials.submit(access.signedIn(token), code, input.choice(), null, null);
    }

    @PutMapping("/{code}/feedback")
    public BlindTrialService.View feedback(@RequestHeader("Authorization") String token, @PathVariable String code,
                                           @RequestBody Feedback input) {
        return trials.submit(access.signedIn(token), code, null, input.rating(), input.suggestion());
    }

    @ExceptionHandler({SecurityException.class, IllegalStateException.class, IllegalArgumentException.class})
    ResponseEntity<?> error(RuntimeException e) {
        return ResponseEntity.status(e instanceof SecurityException ? 403 : 400).body(Map.of("message", e.getMessage()));
    }
}
