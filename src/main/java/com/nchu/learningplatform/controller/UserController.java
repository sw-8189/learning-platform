package com.nchu.learningplatform.controller;

import com.nchu.learningplatform.entity.User;
import com.nchu.learningplatform.service.CourseService;
import com.nchu.learningplatform.service.SessionService;
import com.nchu.learningplatform.service.UploadService;
import com.nchu.learningplatform.service.UserService;
import java.util.Map;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

/**
 * 用户相关接口
 * 提示：这里主要提供一个 /api/users/me，方便前端获取当前登录用户信息
 */
@RestController
@RequiredArgsConstructor
@RequestMapping("/api/users")
@CrossOrigin
@lombok.extern.slf4j.Slf4j
public class UserController {

    private final UserService userService;

    private final SessionService sessions;

    private final CourseService courseService;
    private final UploadService uploads;

    @GetMapping("/me")
    public ResponseEntity<?> me(@RequestHeader("Authorization") String token) {
        Long userId = sessions.getUserIdByToken(token);
        if (userId == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("message", "请先登录或重新登录"));
        }
        User user = userService.getById(userId);
        return ResponseEntity.ok(user);
    }

    /**
     * 更新用户信息
     */
    @PutMapping("/me")
    public ResponseEntity<?> updateUserInfo(@RequestHeader("Authorization") String token, @RequestBody User user) {
        Long userId = sessions.getUserIdByToken(token);
        if (userId == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("message", "请先登录或重新登录"));
        }

        user.setId(userId);

        // 后端防护：不要把 base64 数据或过长字符串写入 avatar_url
        String avatarUrl = user.getAvatarUrl();
        if (avatarUrl != null) {
            if (avatarUrl.startsWith("data:")) {
                return ResponseEntity.badRequest().body(Map.of("message", "请使用文件上传头像"));
            }
            // 与数据库定义保持一致（schema 中为 VARCHAR(2000)），如果项目中列较短，限制更小
            if (avatarUrl.length() > 2000) {
                return ResponseEntity.badRequest().body(Map.of("message", "头像地址过长"));
            }
        }

        try {
            userService.updateUserInfo(user);
            return ResponseEntity.ok(Map.of("message", "个人资料已更新"));
        } catch (Exception e) {
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).body(
                Map.of("message", "更新个人资料失败：" + e.getMessage())
            );
        }
    }

    /**
     * 修改密码
     */
    @PutMapping("/me/password")
    public ResponseEntity<?> updatePassword(
        @RequestHeader("Authorization") String token,
        @RequestBody Map<String, String> payload
    ) {
        Long userId = sessions.getUserIdByToken(token);
        if (userId == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("message", "请先登录或重新登录"));
        }

        String oldPassword = payload.get("oldPassword");
        String newPassword = payload.get("newPassword");

        if (oldPassword == null || newPassword == null) {
            return ResponseEntity.badRequest().body(Map.of("message", "参数不完整"));
        }

        try {
            userService.updatePassword(userId, oldPassword, newPassword);
            return ResponseEntity.ok(Map.of("message", "密码已修改"));
        } catch (Exception e) {
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).body(Map.of("message", e.getMessage()));
        }
    }

    /**
     * 获取用户课程
     */
    @GetMapping("/me/courses")
    public ResponseEntity<?> getUserCourses(@RequestHeader("Authorization") String token) {
        Long userId = sessions.getUserIdByToken(token);
        if (userId == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("message", "请先登录或重新登录"));
        }

        try {
            return ResponseEntity.ok(courseService.getEnrolledCourses(userId));
        } catch (Exception e) {
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).body(
                Map.of("message", "加载课程失败：" + e.getMessage())
            );
        }
    }

    @PostMapping("/me/avatar")
    public ResponseEntity<?> uploadAvatar(
        @RequestHeader("Authorization") String token,
        @RequestParam("avatar") MultipartFile avatar
    ) {
        Long userId = sessions.getUserIdByToken(token);
        if (userId == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("message", "请先登录或重新登录"));
        }
        if (avatar == null || avatar.isEmpty()) {
            return ResponseEntity.badRequest().body(Map.of("message", "未上传文件"));
        }

        try {
            String avatarUrl = uploads.saveAvatar(avatar);
            userService.updateAvatar(userId, avatarUrl);
            return ResponseEntity.ok(Map.of("avatarUrl", avatarUrl));
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(Map.of("message", e.getMessage()));
        } catch (Exception e) {
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).body(
                Map.of("message", "上传失败：" + e.getMessage())
            );
        }
    }

    /**
     * 搜索用户（用于私信功能）
     */
    @GetMapping("/search")
    public ResponseEntity<?> searchUsers(
        @RequestHeader(value = "Authorization", required = false) String token,
        @RequestParam(required = false) String keyword
    ) {
        if (token == null || token.trim().isEmpty()) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("message", "请先登录或重新登录"));
        }
        Long userId = sessions.getUserIdByToken(token);
        if (userId == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("message", "请先登录或重新登录"));
        }

        try {
            return ResponseEntity.ok(userService.searchUsers(keyword));
        } catch (Exception e) {
            log.error("UserController 处理失败", e);
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).body(
                Map.of("message", "搜索用户失败：" + e.getMessage())
            );
        }
    }
}
