package com.nchu.learningplatform.controller;

import static org.springframework.http.HttpStatus.*;

import com.nchu.learningplatform.service.SessionService;
import com.nchu.learningplatform.service.SupportService;
import java.util.Map;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequiredArgsConstructor
@RequestMapping("/api/support")
public class SupportController {

    private final SessionService sessions;
    private final SupportService support;

    record Question(String question) {}

    private long user(String token) {
        Long userId = token == null ? null : sessions.getUserIdByToken(token);
        if (userId == null) throw new ResponseStatusException(UNAUTHORIZED);
        return userId;
    }

    @PostMapping("/ask")
    public SupportService.Answer ask(
        @RequestHeader(value = "Authorization", required = false) String token,
        @RequestBody Question body
    ) {
        long userId = user(token);
        String question = body.question();
        if (question == null || question.isBlank() || question.length() > 500) throw new ResponseStatusException(
            BAD_REQUEST
        );

        return support.ask(userId, question);
    }

    @GetMapping("/agent")
    public Map<String, Object> agent(@RequestHeader(value = "Authorization", required = false) String token) {
        var agent = support.findAgent(user(token));
        if (agent == null) throw new ResponseStatusException(SERVICE_UNAVAILABLE);
        return agent;
    }
}
