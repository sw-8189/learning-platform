package com.nchu.learningplatform.controller;

import com.nchu.learningplatform.dto.LearningProfile;
import com.nchu.learningplatform.service.ChapterAccess;
import com.nchu.learningplatform.service.ProfileService;
import java.util.Map;
import java.util.NoSuchElementException;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/users/me")
@RequiredArgsConstructor
public class ProfileController {
    private final ChapterAccess access;
    private final ProfileService profiles;

    public record Choice(Boolean enabled) {}

    @GetMapping("/learning-profile")
    public LearningProfile profile(@RequestHeader(value="Authorization", required=false) String token) {
        return profiles.get(access.signedIn(token));
    }

    @PutMapping("/topic-consent")
    public LearningProfile consent(@RequestHeader(value="Authorization", required=false) String token,
                                   @RequestBody Choice choice) {
        if (choice.enabled() == null) throw new IllegalArgumentException("请选择是否授权");
        return profiles.change(access.signedIn(token), choice.enabled());
    }

    @DeleteMapping("/question-topics")
    public LearningProfile clear(@RequestHeader(value="Authorization", required=false) String token) {
        return profiles.change(access.signedIn(token), null);
    }

    @PostMapping("/views/{courseId}")
    public void view(@RequestHeader(value="Authorization", required=false) String token, @PathVariable long courseId) {
        profiles.view(access.signedIn(token), courseId);
    }

    @ExceptionHandler({SecurityException.class, NoSuchElementException.class, IllegalArgumentException.class})
    ResponseEntity<?> error(RuntimeException e) {
        int code = e instanceof SecurityException ? 403 : e instanceof NoSuchElementException ? 404 : 400;
        return ResponseEntity.status(code).body(Map.of("message", e.getMessage()));
    }
}
