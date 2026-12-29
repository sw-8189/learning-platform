package com.nchu.learningplatform.controller;

import static org.springframework.http.HttpStatus.*;

import com.alipay.api.AlipayApiException;
import com.nchu.learningplatform.service.PaymentException;
import com.nchu.learningplatform.service.PaymentService;
import com.nchu.learningplatform.service.SessionService;
import java.util.Map;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequiredArgsConstructor
@RequestMapping("/api/payments")
public class PaymentController {

    private final SessionService sessions;
    private final PaymentService service;

    private long user(String token) {
        Long id = token == null ? null : sessions.getUserIdByToken(token);
        if (id == null) throw new ResponseStatusException(UNAUTHORIZED, "请先登录。");
        return id;
    }

    @PostMapping("/courses/{id}")
    public PaymentService.Checkout start(
        @RequestHeader(value = "Authorization", required = false) String token,
        @PathVariable long id
    ) throws AlipayApiException {
        return service.start(user(token), id);
    }

    @PostMapping("/orders/{number}/verify")
    public Map<String, String> verify(
        @RequestHeader(value = "Authorization", required = false) String token,
        @PathVariable String number
    ) throws AlipayApiException {
        return Map.of("state", service.status(user(token), number));
    }

    @PostMapping(value = "/notify", consumes = "application/x-www-form-urlencoded", produces = "text/plain")
    public String notify(@RequestParam Map<String, String> fields) {
        try {
            return service.notification(fields) ? "success" : "failure";
        } catch (AlipayApiException | IllegalArgumentException e) {
            return "failure";
        }
    }

    @ExceptionHandler(ResponseStatusException.class)
    ResponseEntity<?> error(ResponseStatusException e) {
        return ResponseEntity.status(e.getStatusCode()).body(Map.of("message", e.getReason()));
    }

    @ExceptionHandler(PaymentException.class)
    ResponseEntity<?> paymentError(PaymentException e) {
        return ResponseEntity.status(HttpStatus.valueOf(e.reason().name())).body(Map.of("message", e.getMessage()));
    }

    @ExceptionHandler(AlipayApiException.class)
    ResponseEntity<?> unavailable() {
        return ResponseEntity.status(BAD_GATEWAY).body(Map.of("message", "支付宝沙箱暂时不可用，请重试。"));
    }
}
