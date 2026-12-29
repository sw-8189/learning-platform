package com.nchu.learningplatform.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import java.util.List;
import lombok.Data;

@Data
public class RegisterRequest {

    /** 头像 URL（可空） */
    private String avatarUrl;

    @NotBlank(message = "用户名不能为空")
    private String username;

    @Pattern(regexp = "^1[3-9]\\d{9}$", message = "手机号格式不正确")
    private String phone;

    @Email(message = "邮箱格式不正确")
    private String email;

    @NotBlank(message = "密码不能为空")
    private String password;

    /** Gender */
    @NotBlank(message = "性别不能为空")
    private String gender;

    /** Learning Preferences (multiple selection) */
    private List<String> learningPreference;

    /** Course Interests (multiple selection) */
    private List<String> courseInterest;

    /** Learning Goal (single selection) */
    @NotBlank(message = "学习目标不能为空")
    private String learningGoal;

    /** 用户角色：USER（普通用户）或 ADMIN（管理员），默认为USER */
    private String role;
}
