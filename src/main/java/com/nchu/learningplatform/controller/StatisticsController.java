package com.nchu.learningplatform.controller;

import com.nchu.learningplatform.service.SessionService;
import com.nchu.learningplatform.service.StatisticsService;
import java.util.Map;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

/**
 * 统计数据控制器
 */
@RestController
@RequiredArgsConstructor
@RequestMapping("/api/statistics")
@CrossOrigin
@lombok.extern.slf4j.Slf4j
public class StatisticsController {

    private final StatisticsService statisticsService;

    private final SessionService sessions;

    /**
     * 获取用户学习情况统计
     */
    @GetMapping("/user/learning")
    public ResponseEntity<?> getUserLearningStatistics(@RequestHeader("Authorization") String token) {
        Long userId = sessions.getUserIdByToken(token);
        if (userId == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("message", "请先登录或重新登录"));
        }

        try {
            Map<String, Object> statistics = statisticsService.getUserLearningStatistics(userId);
            return ResponseEntity.ok(statistics);
        } catch (Exception e) {
            log.error("StatisticsController 处理失败", e);
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).body(
                Map.of("message", "加载学习统计失败：" + e.getMessage())
            );
        }
    }
}
