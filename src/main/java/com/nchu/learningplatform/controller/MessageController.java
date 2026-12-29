package com.nchu.learningplatform.controller;

import com.nchu.learningplatform.entity.Message;
import com.nchu.learningplatform.service.MessageService;
import com.nchu.learningplatform.service.SessionService;
import java.util.List;
import java.util.Map;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequiredArgsConstructor
@RequestMapping("/api/messages")
@CrossOrigin
@lombok.extern.slf4j.Slf4j
public class MessageController {

    private final MessageService messageService;

    private final SessionService sessions;

    /**
     * 发送私信
     */
    @PostMapping("/send")
    public ResponseEntity<?> sendMessage(
        @RequestHeader(value = "Authorization", required = false) String token,
        @RequestBody Map<String, Object> request
    ) {
        Long senderId = sessions.getUserIdByToken(token);
        if (senderId == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("message", "请先登录或重新登录"));
        }

        try {
            Long receiverId = Long.valueOf(request.get("receiverId").toString());
            String content = request.get("content").toString();

            if (content == null || content.trim().isEmpty()) {
                return ResponseEntity.badRequest().body(Map.of("message", "消息内容不能为空"));
            }

            Message message = messageService.sendMessage(senderId, receiverId, content);
            return ResponseEntity.ok(message);
        } catch (Exception e) {
            log.error("MessageController 处理失败", e);
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).body(
                Map.of("message", "发送消息失败：" + e.getMessage())
            );
        }
    }

    /**
     * 获取与某个用户的会话消息
     */
    @GetMapping("/conversation/{otherUserId}")
    public ResponseEntity<?> getConversation(
        @RequestHeader(value = "Authorization", required = false) String token,
        @PathVariable Long otherUserId
    ) {
        Long userId = sessions.getUserIdByToken(token);
        if (userId == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("message", "请先登录或重新登录"));
        }

        try {
            List<Message> messages = messageService.getConversation(userId, otherUserId);
            return ResponseEntity.ok(messages);
        } catch (Exception e) {
            log.error("MessageController 处理失败", e);
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).body(
                Map.of("message", "获取会话失败：" + e.getMessage())
            );
        }
    }

    /**
     * 获取用户的所有会话列表
     */
    @GetMapping("/conversations")
    public ResponseEntity<?> getConversations(@RequestHeader(value = "Authorization", required = false) String token) {
        Long userId = sessions.getUserIdByToken(token);
        if (userId == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("message", "请先登录或重新登录"));
        }

        try {
            List<Message> conversations = messageService.getConversations(userId);
            return ResponseEntity.ok(conversations);
        } catch (Exception e) {
            log.error("MessageController 处理失败", e);
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).body(
                Map.of("message", "加载会话列表失败：" + e.getMessage())
            );
        }
    }

    /**
     * 获取未读消息数量
     */
    @GetMapping("/unread-count")
    public ResponseEntity<?> getUnreadCount(@RequestHeader(value = "Authorization", required = false) String token) {
        Long userId = sessions.getUserIdByToken(token);
        if (userId == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("message", "请先登录或重新登录"));
        }

        try {
            int count = messageService.getUnreadCount(userId);
            return ResponseEntity.ok(Map.of("count", count));
        } catch (Exception e) {
            log.error("MessageController 处理失败", e);
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).body(
                Map.of("message", "获取未读消息数失败：" + e.getMessage())
            );
        }
    }

    /**
     * 标记单条消息为已读
     */
    @PutMapping("/{messageId}/read")
    public ResponseEntity<?> markMessageAsRead(
        @PathVariable Long messageId,
        @RequestHeader(value = "Authorization", required = false) String token
    ) {
        Long userId = sessions.getUserIdByToken(token);
        if (userId == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("message", "请先登录或重新登录"));
        }

        try {
            messageService.markMessageAsRead(messageId, userId);
            return ResponseEntity.ok(Map.of("message", "消息已读"));
        } catch (Exception e) {
            log.error("MessageController 处理失败", e);
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).body(
                Map.of("message", "标记消息失败：" + e.getMessage())
            );
        }
    }
}
