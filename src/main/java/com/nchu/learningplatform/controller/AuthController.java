package com.nchu.learningplatform.controller;

import com.nchu.learningplatform.dto.LoginRequest;
import com.nchu.learningplatform.dto.RegistrationForm;
import com.nchu.learningplatform.dto.ResetPasswordRequest;
import com.nchu.learningplatform.entity.User;
import com.nchu.learningplatform.service.AuthService;
import com.nchu.learningplatform.service.EmailCodeService;
import com.nchu.learningplatform.service.SessionService;
import com.nchu.learningplatform.service.UserService;
import jakarta.validation.Valid;
import java.util.Map;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequiredArgsConstructor
@RequestMapping("/api/auth")
@CrossOrigin
@lombok.extern.slf4j.Slf4j
public class AuthController {

    private final AuthService authentication;
    private final SessionService sessions;
    private final UserService userService;
    private final EmailCodeService emailCodeService;

    @ExceptionHandler(IllegalArgumentException.class)
    public ResponseEntity<?> invalid(IllegalArgumentException ex) {
        return ResponseEntity.badRequest().body(Map.of("message", ex.getMessage()));
    }

    @PostMapping("/send-code")
    public ResponseEntity<?> sendCode(
        @RequestParam String email,
        @RequestParam(defaultValue = "register") String type
    ) {
        try {
            authentication.sendCode(email, "reset".equals(type));
            return ResponseEntity.ok(Map.of("message", "验证码已发送到你的邮箱，请查收"));
        } catch (AuthService.Cooldown e) {
            return ResponseEntity.status(HttpStatus.TOO_MANY_REQUESTS).body(
                Map.of("message", e.getMessage(), "remainingTime", e.seconds)
            );
        } catch (IllegalStateException e) {
            return ResponseEntity.internalServerError().body(Map.of("message", "验证码发送失败，请稍后重试"));
        }
    }

    @PostMapping("/register")
    public ResponseEntity<?> register(@ModelAttribute RegistrationForm form) {
        try {
            authentication.register(form);
            return ResponseEntity.ok(Map.of("message", "注册成功，请登录"));
        } catch (SecurityException e) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("message", e.getMessage()));
        } catch (IllegalArgumentException e) {
            return invalid(e);
        } catch (Exception e) {
            return ResponseEntity.internalServerError().body(
                Map.of("message", "注册失败，请检查填写的信息。如仍无法注册，请联系客服。")
            );
        }
    }

    @PostMapping("/check-code")
    public ResponseEntity<?> checkCode(@RequestParam String email, @RequestParam String emailCode) {
        if (email == null || email.trim().isEmpty()) {
            return ResponseEntity.badRequest().body(Map.of("message", "邮箱不能为空"));
        }
        if (emailCode == null || emailCode.trim().isEmpty()) {
            return ResponseEntity.badRequest().body(Map.of("message", "验证码不能为空"));
        }
        boolean ok = emailCodeService.checkCode(email.trim(), emailCode.trim());
        if (ok) {
            return ResponseEntity.ok(Map.of("message", "验证码正确"));
        } else {
            return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(
                Map.of("message", "验证码错误或已过期，请检查后重试")
            );
        }
    }

    @PostMapping("/reset-password")
    public ResponseEntity<?> resetPassword(@Valid @RequestBody ResetPasswordRequest request) {
        try {
            authentication.resetPassword(request);
            return ResponseEntity.ok(Map.of("message", "密码已重置，请使用新密码登录"));
        } catch (IllegalArgumentException e) {
            return invalid(e);
        } catch (Exception e) {
            log.error("AuthController 处理失败", e);
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).body(
                Map.of("message", "重置密码失败，请稍后重试")
            );
        }
    }

    @PostMapping("/login")
    public ResponseEntity<?> login(@Valid @RequestBody LoginRequest request) {
        try {
            User user = userService.login(request);
            String token = sessions.create(user.getId());

            return ResponseEntity.ok(
                Map.of("token", token, "userId", user.getId(), "role", user.getRole(), "username", user.getUsername())
            );
        } catch (Exception e) {
            String msg = e.getMessage() != null ? e.getMessage() : "登录失败，请稍后重试";
            if (msg.contains("Account has been frozen") || msg.contains("账号已被冻结")) {
                return ResponseEntity.status(HttpStatus.FORBIDDEN).body(
                    Map.of("message", "账号已被冻结，无法登录。如有疑问，请联系平台管理员或客服。")
                );
            }
            if (msg.contains("Invalid username or password") || msg.contains("用户名或密码错误")) {
                return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(
                    Map.of("message", "用户名或密码错误，请检查后重试。")
                );
            }
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).body(
                Map.of("message", "登录失败，请稍后重试。如仍无法登录，请联系管理员。")
            );
        }
    }

    @GetMapping("/me")
    public ResponseEntity<?> me(@RequestHeader("Authorization") String token) {
        Long userId = sessions.getUserIdByToken(token);
        if (userId == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("message", "请先登录或重新登录"));
        }
        User user = userService.getById(userId);
        return ResponseEntity.ok(user);
    }

    @PostMapping("/logout")
    public ResponseEntity<?> logout(@RequestHeader("Authorization") String token) {
        sessions.logout(token);
        return ResponseEntity.ok(Map.of("message", "已退出登录"));
    }
}
