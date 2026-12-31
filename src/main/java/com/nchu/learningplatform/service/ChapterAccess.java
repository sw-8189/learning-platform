package com.nchu.learningplatform.service;

import com.nchu.learningplatform.mapper.KnowledgeMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

@Service
@RequiredArgsConstructor
public class ChapterAccess {
    private final SessionService sessions;
    private final AdminService admins;
    private final KnowledgeMapper accounts;

    public static final class LoginRequired extends RuntimeException {}

    public long signedIn(String token) {
        Long id = sessions.getUserIdByToken(token);
        if (id == null) throw new LoginRequired();
        if (!accounts.active(id)) throw new SecurityException("账号已停用");
        return id;
    }

    public void requireAdmin(String token) {
        if (!admins.isAdmin(signedIn(token))) throw new SecurityException("仅管理员可管理章节");
    }
}
