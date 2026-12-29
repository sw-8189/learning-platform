package com.nchu.learningplatform.service;

import com.nchu.learningplatform.dto.LoginRequest;
import com.nchu.learningplatform.dto.RegisterRequest;
import com.nchu.learningplatform.entity.User;
import java.util.List;

public interface UserService {
    void register(RegisterRequest request);

    User login(LoginRequest request);

    User getById(Long id);

    void updateUserInfo(User user);
    void updateAvatar(Long userId, String avatarUrl);

    void updatePassword(Long userId, String oldPassword, String newPassword);

    void resetPassword(String email, String newPassword);

    /**
     * 检查邮箱是否已存在
     * @param email 邮箱
     * @return 是否存在
     */
    boolean existsByEmail(String email);
    List<User> searchUsers(String keyword);
}
