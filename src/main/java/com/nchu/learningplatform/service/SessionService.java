package com.nchu.learningplatform.service;

import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.stereotype.Service;

/** 单实例会话存储。控制器只传递令牌，不直接维护登录状态。 */
@Service
public class SessionService {

    private final Map<String, Long> sessions = new ConcurrentHashMap<>();

    public String create(Long userId) {
        String token = UUID.randomUUID().toString();
        sessions.put(token, userId);
        return token;
    }

    public Long getUserIdByToken(String token) {
        return token == null ? null : sessions.get(token);
    }

    public void logout(String token) {
        sessions.remove(token);
    }
}
