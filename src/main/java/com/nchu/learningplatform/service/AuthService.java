package com.nchu.learningplatform.service;

import com.nchu.learningplatform.dto.RegisterRequest;
import com.nchu.learningplatform.dto.RegistrationForm;
import com.nchu.learningplatform.dto.ResetPasswordRequest;
import com.nchu.learningplatform.util.MailUtils;
import java.io.IOException;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

@Service
@RequiredArgsConstructor
public class AuthService {

    private final UserService userService;
    private final EmailCodeService emailCodeService;
    private final UploadService uploads;
    private final MailUtils mailUtils;

    @Value("${app.admin.invite-code:TeamWorkClass-2026}")
    private String adminInviteCode;

    public static class Cooldown extends RuntimeException {

        public final long seconds;

        Cooldown(long seconds) {
            super("请等待 " + seconds + " 秒后重试");
            this.seconds = seconds;
        }
    }

    public void sendCode(String email, boolean reset) {
        if (email == null || !email.matches("^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$")) throw new IllegalArgumentException(
            "邮箱格式不正确"
        );
        if (!emailCodeService.canSendCode(email)) throw new Cooldown(emailCodeService.getRemainingWaitTime(email));
        if (userService.existsByEmail(email) != reset) throw new IllegalArgumentException(
            reset ? "该邮箱尚未注册" : "该邮箱已被注册"
        );
        String code = emailCodeService.generateCode();
        if (!emailCodeService.saveCode(email, code)) throw new Cooldown(emailCodeService.getRemainingWaitTime(email));
        String action = reset ? "重置密码" : "注册";
        String title = "智慧学习平台 - " + action + "验证码";
        String content =
            "<h2>智慧学习平台</h2><p>你的" +
            action +
            "验证码为：</p><h1>" +
            code +
            "</h1><p>验证码 5 分钟内有效，请勿告诉他人。如果不是你本人操作，请忽略本邮件。</p>";
        if (!mailUtils.sendMail(email, content, title)) throw new IllegalStateException("验证码发送失败");
    }

    public void register(RegistrationForm form) throws IOException {
        if (form.username() == null || form.username().trim().isEmpty()) {
            throw new IllegalArgumentException("用户名不能为空");
        }
        if (form.phone() == null || form.phone().trim().isEmpty()) {
            throw new IllegalArgumentException("手机号不能为空");
        }
        if (form.email() == null || form.email().trim().isEmpty()) {
            throw new IllegalArgumentException("邮箱不能为空");
        }
        if (form.password() == null || form.password().isEmpty()) {
            throw new IllegalArgumentException("密码不能为空");
        }
        if (form.gender() == null || form.gender().trim().isEmpty()) {
            throw new IllegalArgumentException("性别不能为空");
        }
        if (form.learningGoal() == null || form.learningGoal().trim().isEmpty()) {
            throw new IllegalArgumentException("学习目标不能为空");
        }
        if (form.learningPreference() == null || form.learningPreference().length == 0) {
            throw new IllegalArgumentException("请至少选择一个学习偏好");
        }
        if (form.courseInterest() == null || form.courseInterest().length == 0) {
            throw new IllegalArgumentException("请至少选择一个课程兴趣");
        }
        if (form.emailCode() == null || form.emailCode().trim().isEmpty()) {
            throw new IllegalArgumentException("验证码不能为空");
        }

        String trimmedEmail = form.email().trim();
        if (!trimmedEmail.matches("^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$")) {
            throw new IllegalArgumentException("邮箱格式不正确");
        }

        String trimmedPhone = form.phone().trim();
        if (!trimmedPhone.matches("^1[3-9]\\d{9}$")) {
            throw new IllegalArgumentException("请输入有效的 11 位手机号码");
        }

        if (!emailCodeService.verifyCode(trimmedEmail, form.emailCode().trim())) {
            throw new IllegalArgumentException("验证码错误或已过期，请重新获取");
        }

        String role = "USER";
        if (form.userRole() != null && !form.userRole().trim().isEmpty()) {
            String trimmedRole = form.userRole().trim().toUpperCase();
            if ("ADMIN".equals(trimmedRole)) {
                if (adminInviteCode == null || adminInviteCode.trim().isEmpty()) {
                    throw new SecurityException("未配置管理员邀请码，暂不支持注册管理员账号");
                }
                if (form.adminInviteCode() == null || form.adminInviteCode().trim().isEmpty()) {
                    throw new IllegalArgumentException("管理员邀请码不能为空");
                }
                if (!adminInviteCode.trim().equals(form.adminInviteCode().trim())) {
                    throw new SecurityException("邀请码无效，请联系平台管理员");
                }
                role = "ADMIN";
            }
        }

        RegisterRequest request = new RegisterRequest();
        request.setUsername(form.username().trim());
        request.setPhone(trimmedPhone);
        request.setEmail(trimmedEmail);
        request.setPassword(form.password());
        request.setGender(form.gender().trim());
        request.setLearningPreference(java.util.Arrays.asList(form.learningPreference()));
        request.setCourseInterest(java.util.Arrays.asList(form.courseInterest()));
        request.setLearningGoal(form.learningGoal().trim());
        if (form.avatar() != null && !form.avatar().isEmpty()) request.setAvatarUrl(uploads.saveAvatar(form.avatar()));
        request.setRole(role);

        userService.register(request);
        emailCodeService.deleteCode(trimmedEmail);
    }

    public void resetPassword(ResetPasswordRequest request) {
        String email = request.getEmail().trim();
        String code = request.getCode().trim();
        String newPassword = request.getNewPassword();

        if (!email.matches("^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$")) {
            throw new IllegalArgumentException("邮箱格式不正确");
        }

        if (!userService.existsByEmail(email)) {
            throw new IllegalArgumentException("该邮箱尚未注册");
        }

        if (!emailCodeService.verifyCode(email, code)) {
            throw new IllegalArgumentException("验证码错误或已过期");
        }

        if (newPassword == null || newPassword.length() < 6) {
            throw new IllegalArgumentException("密码长度至少 6 位");
        }
        if (!newPassword.matches(".*[a-zA-Z].*") || !newPassword.matches(".*\\d.*")) {
            throw new IllegalArgumentException("密码需同时包含字母和数字");
        }

        userService.resetPassword(email, newPassword);
        emailCodeService.deleteCode(email);
    }
}
