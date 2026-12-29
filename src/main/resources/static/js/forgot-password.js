(function () {
    // DOM elements
    const form = document.getElementById('forgotPasswordForm');
    const emailInput = document.getElementById('email');
    const emailStatus = document.getElementById('emailStatus');
    const emailCodeInput = document.getElementById('emailCode');
    const emailCodeStatus = document.getElementById('emailCodeStatus');
    const newPasswordInput = document.getElementById('newPassword');
    const newPasswordStatus = document.getElementById('newPasswordStatus');
    const confirmPasswordInput = document.getElementById('confirmPassword');
    const confirmPasswordStatus = document.getElementById('confirmPasswordStatus');
    const sendCodeBtn = document.getElementById('sendCodeBtn');
    const submitBtn = document.getElementById('submitBtn');

    let isSubmitting = false;
    let isSendingCode = false;
    let countdownTimer = null;
    let emailCodeServerValid = false;

    // Password toggle
    function setupPasswordToggle(toggleId, inputId) {
        const toggle = document.getElementById(toggleId);
        const input = document.getElementById(inputId);
        if (!toggle || !input) return;
        toggle.addEventListener('click', () => {
            const isPassword = input.type === 'password';
            input.type = isPassword ? 'text' : 'password';
            toggle.querySelector('.eye-show').style.display = isPassword ? 'none' : 'block';
            toggle.querySelector('.eye-hide').style.display = isPassword ? 'block' : 'none';
        });
    }
    setupPasswordToggle('newPasswordToggle', 'newPassword');
    setupPasswordToggle('confirmPasswordToggle', 'confirmPassword');

    // Countdown
    function startCountdown(seconds) {
        if (countdownTimer) {
            clearInterval(countdownTimer);
            countdownTimer = null;
        }

        let remaining = seconds;
        sendCodeBtn.disabled = true;
        sendCodeBtn.setAttribute('data-original-text', sendCodeBtn.textContent || '发送验证码');
        sendCodeBtn.style.width = '150px';
        sendCodeBtn.textContent = `${remaining} 秒后重试`;

        countdownTimer = setInterval(() => {
            remaining--;
            if (remaining <= 0) {
                clearInterval(countdownTimer);
                countdownTimer = null;
                sendCodeBtn.disabled = false;
                sendCodeBtn.textContent = sendCodeBtn.getAttribute('data-original-text') || '发送验证码';
                sendCodeBtn.style.width = '';
                isSendingCode = false;
            } else {
                sendCodeBtn.textContent = `${remaining} 秒后重试`;
                sendCodeBtn.disabled = true;
                sendCodeBtn.style.width = '150px';
            }
        }, 1000);
    }

    // Send code
    sendCodeBtn.addEventListener('click', async (e) => {
        e.preventDefault();
        if (sendCodeBtn.disabled || isSendingCode) return;

        const email = emailInput.value.trim();
        if (!email) {
            alert('请先输入邮箱');
            emailInput.focus();
            return;
        }
        if (typeof validators !== 'undefined') {
            const v = validators.email(email);
            if (!v.ok) {
                alert('请先输入有效的邮箱地址');
                emailInput.focus();
                return;
            }
        }

        isSendingCode = true;
        try {
            sendCodeBtn.disabled = true;
            sendCodeBtn.textContent = '发送中...';

            const formData = new URLSearchParams();
            formData.append('email', email);

            const response = await axios.post('/api/auth/send-code?type=reset', formData, {
                headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            });

            if (response.status >= 200 && response.status < 300) {
                alert('验证码已发送，请查收');
                startCountdown(60);
            } else {
                alert(response.data?.message || '发送验证码失败，请稍后重试');
                sendCodeBtn.disabled = false;
                sendCodeBtn.textContent = sendCodeBtn.getAttribute('data-original-text') || '发送验证码';
                isSendingCode = false;
            }
        } catch (err) {
            const errorMessage = platformError(err.response?.data?.message, '发送验证码失败，请稍后重试');
            alert(errorMessage);
            if (err.response?.status === 429) {
                startCountdown(err.response?.data?.remainingTime || 60);
            } else {
                sendCodeBtn.disabled = false;
                sendCodeBtn.textContent = sendCodeBtn.getAttribute('data-original-text') || '发送验证码';
                isSendingCode = false;
            }
        }
    });

    // Real-time code validation
    emailCodeInput.addEventListener('input', async () => {
        const code = emailCodeInput.value.trim();
        emailCodeServerValid = false;
        if (!code) {
            setInputStatus(emailCodeInput, emailCodeStatus, null, '');
            return;
        }
        if (!/^\d{6}$/.test(code)) {
            setInputStatus(emailCodeInput, emailCodeStatus, false, '请输入 6 位数字验证码');
            return;
        }

        const email = emailInput.value.trim();
        if (!email) {
            setInputStatus(emailCodeInput, emailCodeStatus, false, '请先填写邮箱并获取验证码');
            return;
        }

        try {
            const formData = new URLSearchParams();
            formData.append('email', email);
            formData.append('emailCode', code);

            const resp = await axios.post('/api/auth/check-code', formData, {
                headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            });
            if (resp.status >= 200 && resp.status < 300) {
                emailCodeServerValid = true;
                setInputStatus(emailCodeInput, emailCodeStatus, true, '验证码正确');
            }
        } catch (err) {
            emailCodeServerValid = false;
            setInputStatus(
                emailCodeInput,
                emailCodeStatus,
                false,
                platformError(err.response?.data?.message, '验证码错误或已过期')
            );
        }
    });

    // Form submit
    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        if (isSubmitting) return;

        if (typeof validators === 'undefined' || typeof setInputStatus === 'undefined') {
            alert('页面加载失败，请刷新重试');
            return;
        }

        const email = emailInput.value.trim();
        const emailCode = emailCodeInput.value.trim();
        const newPassword = newPasswordInput.value;
        const confirmPassword = confirmPasswordInput.value;

        const v1 = validators.email(email);
        const v2 = validators.password(newPassword);
        const same = newPassword === confirmPassword;
        const emailCodeValid = emailCode && /^\d{6}$/.test(emailCode);

        setInputStatus(emailInput, emailStatus, v1.ok, v1.msg);
        setInputStatus(newPasswordInput, newPasswordStatus, v2.ok, v2.msg);
        setInputStatus(
            confirmPasswordInput,
            confirmPasswordStatus,
            same,
            same ? '两次密码一致' : '两次输入的密码不一致'
        );
        if (emailCodeValid) {
            setInputStatus(
                emailCodeInput,
                emailCodeStatus,
                emailCodeServerValid ? true : null,
                emailCodeServerValid ? '验证码正确' : '请输入 6 位数字验证码'
            );
        } else {
            setInputStatus(emailCodeInput, emailCodeStatus, false, '请输入 6 位数字验证码');
        }

        if (!v1.ok || !v2.ok || !same || !emailCodeValid) {
            alert('请先修正表单中的错误');
            return;
        }

        isSubmitting = true;
        submitBtn.disabled = true;
        submitBtn.textContent = '正在重置…';

        try {
            const response = await axios.post('/api/auth/reset-password', {
                email: email,
                code: emailCode,
                newPassword: newPassword,
            });

            if (response.status >= 200 && response.status < 300) {
                alert(response.data?.message || '密码已重置，请使用新密码登录。');
                window.location.replace('login.html');
            } else {
                alert(response.data?.message || '密码重置失败，请稍后重试');
            }
        } catch (err) {
            const errorMessage = platformError(err.response?.data?.message, '密码重置失败，请稍后重试');
            alert(errorMessage);
        } finally {
            isSubmitting = false;
            submitBtn.disabled = false;
            submitBtn.textContent = '重置密码';
        }
    });
})();
