package com.nchu.learningplatform.controller;

import com.nchu.learningplatform.dto.PageResult;
import com.nchu.learningplatform.entity.Course;
import com.nchu.learningplatform.entity.User;
import com.nchu.learningplatform.service.AdminService;
import com.nchu.learningplatform.service.SessionService;
import jakarta.servlet.http.HttpServletRequest;
import java.util.Map;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

/**
 * 管理员控制器
 * 提供管理员功能接口：用户管理、课程管理、数据统计
 */
@RestController
@RequiredArgsConstructor
@RequestMapping("/api/admin")
@CrossOrigin
@lombok.extern.slf4j.Slf4j
public class AdminController {

    private final AdminService adminService;

    private final SessionService sessions;

    /** 管理端所有入口执行同一校验；操作人编号只能来自会话。 */
    @ModelAttribute
    void authorize(@RequestHeader(value = "Authorization", required = false) String token, HttpServletRequest request) {
        if (token == null || token.isBlank()) throw new ResponseStatusException(
            HttpStatus.UNAUTHORIZED,
            "请先登录或重新登录"
        );
        Long id = sessions.getUserIdByToken(token);
        if (!adminService.isAdmin(id)) throw new ResponseStatusException(HttpStatus.FORBIDDEN, "仅管理员可访问");
        request.setAttribute("adminId", id);
    }

    @ExceptionHandler(ResponseStatusException.class)
    ResponseEntity<?> forbidden(ResponseStatusException error) {
        return ResponseEntity.status(error.getStatusCode()).body(Map.of("message", error.getReason()));
    }

    // ==================== 用户管理 ====================

    /**
     * 获取用户列表（分页）
     */
    @GetMapping("/users")
    public ResponseEntity<?> getUserList(
        @RequestParam(defaultValue = "1") Integer page,
        @RequestParam(defaultValue = "10") Integer size,
        @RequestParam(required = false) String keyword
    ) {
        try {
            PageResult<User> result = adminService.getUserList(page, size, keyword);
            return ResponseEntity.ok(result);
        } catch (Exception e) {
            log.error("AdminController 处理失败", e);
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).body(
                Map.of("message", "获取用户列表失败：" + e.getMessage())
            );
        }
    }

    /**
     * 获取用户详情
     */
    @GetMapping("/users/{id}")
    public ResponseEntity<?> getUserDetail(@PathVariable Long id) {
        try {
            User user = adminService.getUserById(id);
            if (user == null) {
                return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("message", "用户不存在"));
            }
            // 不返回密码
            user.setPassword(null);
            return ResponseEntity.ok(user);
        } catch (Exception e) {
            log.error("AdminController 处理失败", e);
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).body(
                Map.of("message", "获取用户详情失败：" + e.getMessage())
            );
        }
    }

    /**
     * 删除用户
     */
    @DeleteMapping("/users/{id}")
    public ResponseEntity<?> deleteUser(@PathVariable Long id) {
        try {
            adminService.deleteUser(id);
            return ResponseEntity.ok(Map.of("message", "用户已删除"));
        } catch (Exception e) {
            log.error("AdminController 处理失败", e);
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).body(
                Map.of("message", "删除用户失败：" + e.getMessage())
            );
        }
    }

    /**
     * 冻结用户
     */
    @PutMapping("/users/{id}/freeze")
    public ResponseEntity<?> freezeUser(@PathVariable Long id) {
        try {
            adminService.freezeUser(id);
            return ResponseEntity.ok(Map.of("message", "用户已冻结"));
        } catch (Exception e) {
            log.error("AdminController 处理失败", e);
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).body(
                Map.of("message", "冻结用户失败：" + e.getMessage())
            );
        }
    }

    /**
     * 恢复用户
     */
    @PutMapping("/users/{id}/unfreeze")
    public ResponseEntity<?> unfreezeUser(@PathVariable Long id) {
        try {
            adminService.unfreezeUser(id);
            return ResponseEntity.ok(Map.of("message", "用户已解冻"));
        } catch (Exception e) {
            log.error("AdminController 处理失败", e);
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).body(
                Map.of("message", "解冻用户失败：" + e.getMessage())
            );
        }
    }

    // ==================== 课程管理 ====================

    /**
     * 获取所有课程列表（分页）
     */
    @GetMapping("/courses")
    public ResponseEntity<?> getCourseList(
        @RequestParam(defaultValue = "1") Integer page,
        @RequestParam(defaultValue = "10") Integer size,
        @RequestParam(required = false) String keyword
    ) {
        try {
            PageResult<Course> result = adminService.getCourseList(page, size, keyword);
            return ResponseEntity.ok(result);
        } catch (Exception e) {
            log.error("AdminController 处理失败", e);
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).body(
                Map.of("message", "获取课程列表失败：" + e.getMessage())
            );
        }
    }

    /**
     * 添加新课程
     */
    @PostMapping("/courses")
    public ResponseEntity<?> addCourse(
        @RequestParam(required = false) MultipartFile cover,
        @RequestParam String title,
        @RequestParam(required = false) String description,
        @RequestParam(required = false) String detailDescription,
        @RequestParam(required = false) String level,
        @RequestParam(required = false) String category,
        @RequestParam(required = false) String teacher,
        @RequestParam(required = false) String teacherIntro,
        @RequestParam(required = false) Double price,
        @RequestParam(required = false) String tags,
        @RequestParam(required = false) String courseOutline,
        @RequestParam(required = false) String courseImages,
        @RequestParam(required = false) String duration
    ) {
        try {
            Course course = adminService.addCourse(
                cover,
                title,
                description,
                detailDescription,
                level,
                category,
                teacher,
                teacherIntro,
                price,
                tags,
                courseOutline,
                courseImages,
                duration
            );
            return ResponseEntity.ok(Map.of("message", "课程已添加", "course", course));
        } catch (Exception e) {
            log.error("AdminController 处理失败", e);
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).body(
                Map.of("message", "添加课程失败：" + e.getMessage())
            );
        }
    }

    /**
     * 更新课程信息
     */
    @PutMapping("/courses/{id}")
    public ResponseEntity<?> updateCourse(
        @PathVariable Long id,
        @RequestParam(required = false) MultipartFile cover,
        @RequestParam(required = false) String title,
        @RequestParam(required = false) String description,
        @RequestParam(required = false) String detailDescription,
        @RequestParam(required = false) String level,
        @RequestParam(required = false) String category,
        @RequestParam(required = false) String teacher,
        @RequestParam(required = false) String teacherIntro,
        @RequestParam(required = false) Double price,
        @RequestParam(required = false) String tags,
        @RequestParam(required = false) String courseOutline,
        @RequestParam(required = false) String courseImages,
        @RequestParam(required = false) String duration
    ) {
        try {
            Course course = adminService.updateCourse(
                id,
                cover,
                title,
                description,
                detailDescription,
                level,
                category,
                teacher,
                teacherIntro,
                price,
                tags,
                courseOutline,
                courseImages,
                duration
            );
            return ResponseEntity.ok(Map.of("message", "课程已更新", "course", course));
        } catch (Exception e) {
            log.error("AdminController 处理失败", e);
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).body(
                Map.of("message", "更新课程失败：" + e.getMessage())
            );
        }
    }

    /**
     * 删除课程
     */
    @DeleteMapping("/courses/{id}")
    public ResponseEntity<?> deleteCourse(@RequestAttribute Long adminId, @PathVariable Long id) {
        try {
            adminService.deleteCourse(id, adminId);
            return ResponseEntity.ok(Map.of("message", "课程已删除，已通知相关用户"));
        } catch (Exception e) {
            log.error("AdminController 处理失败", e);
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).body(
                Map.of("message", "删除课程失败：" + e.getMessage())
            );
        }
    }

    // ==================== 数据统计 ====================

    /**
     * 获取平台统计数据
     */
    @GetMapping("/statistics")
    public ResponseEntity<?> getStatistics() {
        try {
            Map<String, Object> statistics = adminService.getPlatformStatistics();
            return ResponseEntity.ok(statistics);
        } catch (Exception e) {
            log.error("AdminController 处理失败", e);
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).body(
                Map.of("message", "获取统计数据失败：" + e.getMessage())
            );
        }
    }

    // ==================== 公告管理 ====================

    /**
     * 发送公告给所有用户
     */
    @PostMapping("/announcement")
    public ResponseEntity<?> sendAnnouncement(
        @RequestAttribute Long adminId,
        @RequestBody Map<String, String> payload
    ) {
        try {
            String title = payload.get("title");
            String content = payload.get("content");

            if (title == null || title.trim().isEmpty()) {
                return ResponseEntity.badRequest().body(Map.of("message", "公告标题不能为空"));
            }

            if (content == null || content.trim().isEmpty()) {
                return ResponseEntity.badRequest().body(Map.of("message", "公告内容不能为空"));
            }
            adminService.sendAnnouncementToAllUsers(title.trim(), content.trim(), adminId);

            return ResponseEntity.ok(Map.of("message", "公告已发送"));
        } catch (Exception e) {
            log.error("AdminController 处理失败", e);
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).body(
                Map.of("message", "发送公告失败：" + e.getMessage())
            );
        }
    }
}
