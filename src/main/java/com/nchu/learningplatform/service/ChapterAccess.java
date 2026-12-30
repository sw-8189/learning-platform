package com.nchu.learningplatform.service;

import com.nchu.learningplatform.mapper.KnowledgeMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

@Service
@RequiredArgsConstructor
public class ChapterAccess {
    private final SessionService sessions;
    private final AdminService admins;
    private final KnowledgeMapper accounts;

    public long signedIn(String token) {
        Long id = sessions.getUserIdByToken(token);
        if (id == null) throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "请重新登录");
        if (!accounts.active(id)) throw new SecurityException("账号已停用");
        return id;
    }

    public void requireAdmin(String token) {
        if (!admins.isAdmin(signedIn(token))) throw new SecurityException("仅管理员可管理章节");
    }
}
