package com.nchu.learningplatform.dto;

import org.springframework.web.multipart.MultipartFile;

/** 只绑定注册表单允许的字段，内部角色和头像地址由服务层确定。 */
public record RegistrationForm(
    MultipartFile avatar,
    String username,
    String phone,
    String email,
    String password,
    String gender,
    String[] learningPreference,
    String[] courseInterest,
    String learningGoal,
    String emailCode,
    String userRole,
    String adminInviteCode
) {}
