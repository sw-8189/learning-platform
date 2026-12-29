(function initAvatarUpload() {
    const avatarInput = document.getElementById('avatar');
    const avatarPreview = document.getElementById('avatarPreview');
    const avatarRemove = document.getElementById('avatarRemove');
    const avatarUpload = document.getElementById('avatarUpload');
    const avatarFeedback = document.getElementById('avatarFeedback');
    const defaultAvatarSvg = `
        <svg width="48" height="48" viewBox="0 0 24 24" fill="none">
            <circle cx="12" cy="12" r="10" stroke="#a0aec0" stroke-width="2"/>
            <path d="M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4z" fill="#a0aec0"/>
            <path d="M6 20v-2c0-2.21 1.79-4 4-4h4c2.21 0 4 1.79 4 4v2" fill="#a0aec0"/>
        </svg>
    `;

    const updateAvatarMessage = (text = '', type = 'info') => {
        if (!avatarFeedback) return;
        avatarFeedback.textContent = text;
        avatarFeedback.className = `avatar-feedback ${type !== 'info' ? type : ''}`.trim();
    };

    const resetAvatarState = (message = '', type = 'info') => {
        if (avatarPreview) {
            avatarPreview.innerHTML = defaultAvatarSvg;
        }
        if (avatarInput) {
            avatarInput.value = '';
        }
        if (avatarRemove) {
            avatarRemove.style.display = 'none';
        }
        updateAvatarMessage(message, type);
    };

    // 只绑定一次，避免重复绑定导致需要上传2次
    if (avatarUpload && avatarInput && avatarPreview && !avatarInput.hasAttribute('data-listener-bound')) {
        avatarInput.setAttribute('data-listener-bound', 'true');
        avatarUpload.addEventListener('click', () => {
            updateAvatarMessage('', 'info');
            avatarInput.click();
        });
        avatarInput.addEventListener('click', () => updateAvatarMessage('', 'info'));
        avatarInput.addEventListener('change', () => {
            const file = avatarInput.files[0];
            if (!file) return;
            updateAvatarMessage('', 'info');

            // 验证文件大小（限制 2MB）
            const maxSize = 2 * 1024 * 1024; // 2MB
            if (file.size > maxSize) {
                resetAvatarState('头像文件大小不能超过 2MB，请重新选择。', 'error');
                return;
            }

            // 验证文件类型
            const validTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/gif'];
            const validExtensions = ['.jpg', '.jpeg', '.png', '.gif'];
            const fileName = file.name.toLowerCase();
            const isValidType = validTypes.includes(file.type) || validExtensions.some((ext) => fileName.endsWith(ext));
            if (!isValidType) {
                resetAvatarState('头像文件格式不支持，仅支持 JPG、JPEG、PNG、GIF。', 'error');
                return;
            }

            const reader = new FileReader();
            reader.onload = (e) => {
                avatarPreview.innerHTML = `<img src="${e.target.result}" alt="头像预览">`;
                if (avatarRemove) avatarRemove.style.display = 'flex';
                updateAvatarMessage('头像上传成功，可以继续注册。', 'success');
            };
            reader.readAsDataURL(file);
        });
    }

    avatarRemove &&
        avatarRemove.addEventListener('click', (e) => {
            e.stopPropagation();
            resetAvatarState('已移除已上传的头像。', 'info');
        });
})();

// ================== Register表单处理 ==================
// 确保在DOM加载完成后执行
(function initRegisterPage() {
    // 如果DOM还未加载完成，等待加载完成
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initRegisterPage);
        return;
    }

    const form = document.getElementById('registerForm');
    if (!form) {
        console.error('注册表单未找到，请检查HTML结构');
        return;
    }

    console.log('注册表单初始化完成，事件监听器已绑定');

    const usernameInput = document.getElementById('username');
    const usernameStatus = document.getElementById('usernameStatus');

    const phoneInput = document.getElementById('phone');
    const phoneStatus = document.getElementById('phoneStatus');

    const emailInput = document.getElementById('email');
    const emailStatus = document.getElementById('emailStatus');

    const passwordInput = document.getElementById('password');
    const passwordStatus = document.getElementById('passwordStatus');
    const passwordStrengthBar = document.getElementById('passwordStrengthBar');
    const passwordStrengthText = document.getElementById('passwordStrengthText');
    const passwordRules = document.querySelectorAll('.password-rules li');

    const confirmPasswordInput = document.getElementById('confirmPassword');
    const confirmPasswordStatus = document.getElementById('confirmPasswordStatus');

    const passwordToggle = document.getElementById('passwordToggle');
    const confirmPasswordToggle = document.getElementById('confirmPasswordToggle');
    const agreementCheckbox = document.getElementById('agreement');
    const adminInviteContainer = document.getElementById('adminInviteContainer');
    const adminInviteInput = document.getElementById('adminInviteCode');
    const adminInviteHelp = document.getElementById('adminInviteHelp');
    const adminInviteTip = document.getElementById('adminInviteTip');

    // 实时校验
    usernameInput &&
        usernameInput.addEventListener('input', () => {
            const { ok, msg } = validators.username(usernameInput.value.trim());
            setInputStatus(usernameInput, usernameStatus, ok, msg);
        });

    phoneInput &&
        phoneInput.addEventListener('input', () => {
            const { ok, msg } = validators.phone(phoneInput.value.trim());
            setInputStatus(phoneInput, phoneStatus, ok, msg);
        });

    emailInput &&
        emailInput.addEventListener('input', () => {
            const { ok, msg } = validators.email(emailInput.value.trim());
            setInputStatus(emailInput, emailStatus, ok, msg);
        });

    passwordInput &&
        passwordInput.addEventListener('input', () => {
            const { ok, msg } = validators.password(passwordInput.value);
            setInputStatus(passwordInput, passwordStatus, ok, msg);
            updatePasswordUI(passwordInput.value);

            if (confirmPasswordInput && confirmPasswordInput.value) {
                const same = confirmPasswordInput.value === passwordInput.value;
                setInputStatus(
                    confirmPasswordInput,
                    confirmPasswordStatus,
                    same,
                    same ? '两次密码一致' : '两次密码不一致'
                );
            }
        });

    confirmPasswordInput &&
        confirmPasswordInput.addEventListener('input', () => {
            if (!passwordInput) return;
            const same = confirmPasswordInput.value === passwordInput.value;
            setInputStatus(confirmPasswordInput, confirmPasswordStatus, same, same ? '两次密码一致' : '两次密码不一致');
        });

    const bindPasswordToggle = (input, toggleBtn) => {
        if (!input || !toggleBtn) return;
        const eyeShow = toggleBtn.querySelector('.eye-show');
        const eyeHide = toggleBtn.querySelector('.eye-hide');
        toggleBtn.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            const currentType = input.getAttribute('type') || 'password';
            const newType = currentType === 'password' ? 'text' : 'password';
            input.setAttribute('type', newType);
            toggleBtn.setAttribute('aria-pressed', (newType === 'text').toString());
            toggleBtn.classList.toggle('is-visible', newType === 'text');
            if (eyeShow && eyeHide) {
                if (newType === 'text') {
                    eyeShow.style.display = 'none';
                    eyeHide.style.display = 'block';
                } else {
                    eyeShow.style.display = 'block';
                    eyeHide.style.display = 'none';
                }
            }
        });
    };

    // 确保在DOM加载完成后绑定
    if (passwordInput && passwordToggle) {
        bindPasswordToggle(passwordInput, passwordToggle);
    }
    if (confirmPasswordInput && confirmPasswordToggle) {
        bindPasswordToggle(confirmPasswordInput, confirmPasswordToggle);
    }

    // 管理员邀请码显示/隐藏
    const roleRadios = document.querySelectorAll('input[name="userRole"]');
    if (roleRadios && adminInviteContainer && adminInviteInput) {
        const updateAdminInviteVisibility = () => {
            const selected = document.querySelector('input[name="userRole"]:checked');
            if (selected && selected.value === 'ADMIN') {
                adminInviteContainer.style.display = 'block';
            } else {
                adminInviteContainer.style.display = 'none';
                adminInviteInput.value = '';
                adminInviteTip && adminInviteTip.classList.remove('show');
            }
        };
        roleRadios.forEach((r) => r.addEventListener('change', updateAdminInviteVisibility));
        updateAdminInviteVisibility();
    }

    if (adminInviteHelp && adminInviteTip) {
        adminInviteHelp.addEventListener('click', () => {
            adminInviteTip.classList.toggle('show');
        });
    }

    function updatePasswordUI(value) {
        if (!passwordStrengthBar || !passwordStrengthText) return;

        const hasLength = value.length >= 6;
        const hasLetter = /[a-zA-Z]/.test(value);
        const hasNumber = /\d/.test(value);
        let score = 0;
        score += hasLength ? 1 : 0;
        score += hasLetter ? 1 : 0;
        score += hasNumber ? 1 : 0;

        const levelMap = [
            { text: '安全性：弱', color: '#f56565', width: '33%' },
            { text: '安全性：中', color: '#ed8936', width: '66%' },
            { text: '安全性：强', color: '#48bb78', width: '100%' },
        ];

        if (!value) {
            passwordStrengthBar.style.width = '0%';
            passwordStrengthBar.style.background = '#e2e8f0';
            passwordStrengthText.textContent = '安全性：--';
        } else {
            const level = levelMap[Math.max(score - 1, 0)];
            passwordStrengthBar.style.width = level.width;
            passwordStrengthBar.style.background = level.color;
            passwordStrengthText.textContent = level.text;
        }

        passwordRules.forEach((rule) => {
            const ruleType = rule.getAttribute('data-rule');
            let passed = false;
            if (ruleType === 'length') passed = hasLength;
            if (ruleType === 'letter') passed = hasLetter;
            if (ruleType === 'number') passed = hasNumber;
            rule.classList.toggle('pass', passed);
        });
    }
    updatePasswordUI('');

    // Send Code功能
    const sendCodeBtn = document.getElementById('sendCodeBtn');
    const emailCodeInput = document.getElementById('emailCode');
    const emailCodeStatus = document.getElementById('emailCodeStatus');
    let countdownTimer = null;
    let countdownSeconds = 0;

    // 防止重复提交的标志（必须在事件监听器外部定义）
    let isSubmitting = false;

    function startCountdown(seconds) {
        // 清除之前的定时器，防止多个定时器同时运行导致跳动
        if (countdownTimer) {
            clearInterval(countdownTimer);
            countdownTimer = null;
        }

        const sendCodeBtn = document.getElementById('sendCodeBtn');
        if (!sendCodeBtn) return;

        let remaining = seconds;
        sendCodeBtn.disabled = true;
        sendCodeBtn.setAttribute('data-original-text', sendCodeBtn.textContent || '发送验证码');
        // 使用固定宽度的文本格式，避免按钮跳动
        // 确保按钮宽度固定，不会因为文本长度变化而跳动
        sendCodeBtn.style.width = '150px';
        sendCodeBtn.textContent = `${remaining}秒后重试`;

        // 使用 setInterval 而不是递归的 setTimeout，避免跳动
        countdownTimer = setInterval(() => {
            remaining--;
            if (remaining <= 0) {
                clearInterval(countdownTimer);
                countdownTimer = null;
                sendCodeBtn.disabled = false;
                const original = sendCodeBtn.getAttribute('data-original-text') || '发送验证码';
                sendCodeBtn.textContent = original;
                sendCodeBtn.style.width = ''; // 恢复CSS中的宽度设置
                isSendingCode = false; // 重置发送标志
            } else {
                // 使用固定格式，避免文本长度变化导致跳动
                sendCodeBtn.textContent = `${remaining}秒后重试`;
                // 确保按钮始终保持禁用状态和固定宽度
                sendCodeBtn.disabled = true;
                sendCodeBtn.style.width = '150px';
            }
        }, 1000);
    }

    // Bind send verification code button event (bind only once to avoid duplicate sending)
    let isSendingCode = false; // 防止重复发送的标志

    // Check if button already has event listener bound
    if (sendCodeBtn && !sendCodeBtn.hasAttribute('data-listener-bound')) {
        sendCodeBtn.setAttribute('data-listener-bound', 'true');
        console.log('绑定发送验证码按钮事件'); // 调试信息

        sendCodeBtn.addEventListener(
            'click',
            async (e) => {
                console.log('发送验证码按钮被点击'); // 调试信息
                e.preventDefault(); // 防止表单提交
                e.stopPropagation(); // 阻止事件冒泡
                e.stopImmediatePropagation(); // 阻止同一元素上的其他事件监听器

                // Check if button is disabled (during countdown)
                if (sendCodeBtn.disabled || isSendingCode) {
                    console.log('按钮已禁用或正在发送中，忽略点击');
                    return;
                }

                if (!emailInput) {
                    console.error('邮箱输入框未找到');
                    alert('邮箱输入框未找到');
                    return;
                }

                // Check if validators is defined
                if (typeof validators === 'undefined') {
                    console.error('validators 未定义，请检查 script.js 是否已加载');
                    alert('页面初始化失败，请刷新页面重试');
                    return;
                }

                const email = emailInput.value.trim();

                // Validate email format
                if (!email) {
                    alert('请先输入邮箱地址');
                    emailInput.focus();
                    return;
                }

                const emailValid = validators.email(email);
                if (!emailValid.ok) {
                    alert('请先输入正确的邮箱地址');
                    emailInput.focus();
                    return;
                }

                // Set sending flag to prevent duplicate clicks
                isSendingCode = true;
                try {
                    sendCodeBtn.disabled = true;
                    sendCodeBtn.textContent = '发送中...';

                    // Send form data using URLSearchParams
                    const formData = new URLSearchParams();
                    formData.append('email', email);

                    const response = await axios.post('/api/auth/send-code', formData, {
                        headers: {
                            'Content-Type': 'application/x-www-form-urlencoded',
                        },
                    });

                    if (response.status >= 200 && response.status < 300) {
                        alert('验证码已发送到您的邮箱，请查收');
                        if (emailCodeInput && emailCodeStatus) {
                            setInputStatus(emailCodeInput, emailCodeStatus, null, '');
                        }
                        // Start 60 second countdown
                        startCountdown(60);
                    } else {
                        alert(response.data?.message || '发送验证码失败，请稍后重试');
                        sendCodeBtn.disabled = false;
                        const original = sendCodeBtn.getAttribute('data-original-text') || '发送验证码';
                        sendCodeBtn.textContent = original;
                        isSendingCode = false;
                    }
                } catch (err) {
                    console.error('发送验证码失败:', err);
                    const errorMessage = platformError(err.response?.data?.message, '发送验证码失败，请稍后重试');
                    alert(errorMessage);

                    // If returns 429 (Too Many Requests), show countdown
                    if (err.response?.status === 429) {
                        const remainingTime = err.response?.data?.remainingTime || 60;
                        startCountdown(remainingTime);
                    } else {
                        sendCodeBtn.disabled = false;
                        const original = sendCodeBtn.getAttribute('data-original-text') || '发送验证码';
                        sendCodeBtn.textContent = original;
                        isSendingCode = false;
                    }
                }
            },
            true
        ); // 使用捕获阶段，确保优先执行
    } else if (sendCodeBtn) {
        console.log('发送验证码按钮事件已绑定，跳过重复绑定');
    } else {
        console.error('发送验证码按钮未找到');
    }

    // Verification code input validation + real-time backend validation
    let emailCodeServerValid = false;
    if (emailCodeInput && emailCodeStatus) {
        emailCodeInput.addEventListener('input', async () => {
            const code = emailCodeInput.value.trim();
            emailCodeServerValid = false;
            if (!code) {
                setInputStatus(emailCodeInput, emailCodeStatus, null, '');
                return;
            }
            if (!/^\d{6}$/.test(code)) {
                setInputStatus(emailCodeInput, emailCodeStatus, false, '请输入6位数字验证码');
                return;
            }

            // First pass local format validation, then request backend real-time validation
            const email = emailInput ? emailInput.value.trim() : '';
            if (!email) {
                setInputStatus(emailCodeInput, emailCodeStatus, false, '请先输入邮箱并获取验证码');
                return;
            }

            try {
                // Send form data using URLSearchParams
                const formData = new URLSearchParams();
                formData.append('email', email);
                formData.append('emailCode', code);

                const resp = await axios.post('/api/auth/check-code', formData, {
                    headers: {
                        'Content-Type': 'application/x-www-form-urlencoded',
                    },
                });
                if (resp.status >= 200 && resp.status < 300) {
                    emailCodeServerValid = true;
                    setInputStatus(emailCodeInput, emailCodeStatus, true, '验证码正确');
                }
            } catch (err) {
                emailCodeServerValid = false;
                const msg = platformError(err.response?.data?.message, '验证码错误或已过期，请重新输入');
                setInputStatus(emailCodeInput, emailCodeStatus, false, msg);
            }
        });
    }

    // Reset button additional state style handling
    const resetBtn = document.getElementById('resetBtn');
    resetBtn &&
        resetBtn.addEventListener('click', (e) => {
            // Prevent default form reset behavior, manually handle all resets
            e.preventDefault();

            [
                [usernameInput, usernameStatus],
                [phoneInput, phoneStatus],
                [emailInput, emailStatus],
                [passwordInput, passwordStatus],
                [confirmPasswordInput, confirmPasswordStatus],
                [emailCodeInput, emailCodeStatus],
            ].forEach(([input, status]) => {
                if (input) {
                    input.value = '';
                    input.classList.remove('input-error', 'input-success');
                    // Reset password input type
                    if (input.type === 'text' && (input.id === 'password' || input.id === 'confirmPassword')) {
                        input.type = 'password';
                    }
                }
                if (status) {
                    status.textContent = '';
                    status.classList.remove('status-error', 'status-success');
                }
            });
            if (agreementCheckbox) agreementCheckbox.checked = false;

            // Reset avatar
            const avatarInput = document.getElementById('avatar');
            const avatarPreview = document.getElementById('avatarPreview');
            const avatarRemove = document.getElementById('avatarRemove');
            if (avatarInput) {
                avatarInput.value = '';
                // Clear file selection
                avatarInput.files = null;
            }
            if (avatarPreview) {
                avatarPreview.innerHTML = `
                <svg width="48" height="48" viewBox="0 0 24 24" fill="none">
                    <circle cx="12" cy="12" r="10" stroke="#a0aec0" stroke-width="2"/>
                    <path d="M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4z"
                          fill="#a0aec0"/>
                    <path d="M6 20v-2c0-2.21 1.79-4 4-4h4c2.21 0 4 1.79 4 4v2" fill="#a0aec0"/>
                </svg>
            `;
            }
            if (avatarRemove) avatarRemove.style.display = 'none';

            // Reset radio and checkbox
            document.querySelectorAll('input[type="radio"]').forEach((radio) => (radio.checked = false));
            document.querySelectorAll('input[type="checkbox"]').forEach((checkbox) => {
                if (checkbox.id !== 'agreement') {
                    checkbox.checked = false;
                }
            });

            // Reset verification code button state
            if (sendCodeBtn) {
                sendCodeBtn.disabled = false;
                sendCodeBtn.textContent = '发送验证码';
            }
            if (countdownTimer) {
                clearTimeout(countdownTimer);
                countdownTimer = null;
            }
        });

    // Submit
    // Mark form as handled to prevent duplicate processing in script.js
    // Ensure to reset registration status (prevent previous registration status from affecting)
    window.registrationSuccess = false;
    form.removeAttribute('data-registered');

    // Ensure event listeners are correctly bound (use capture phase to ensure priority execution)
    // Use capture phase to ensure priority execution, prevent events in script.js from executing first
    form.addEventListener(
        'submit',
        async (e) => {
            console.log('表单提交事件触发'); // 调试信息
            e.preventDefault(); // 先阻止默认提交
            e.stopPropagation(); // 阻止事件冒泡，防止 script.js 中的处理
            e.stopImmediatePropagation(); // 阻止同一元素上的其他事件监听器

            // Prevent duplicate processing: if already processing or succeeded, return immediately
            // Note: Only check isSubmitting, not window.registrationSuccess (because it may still be true after page refresh)
            if (isSubmitting) {
                console.log('正在提交中，阻止重复提交'); // 调试信息
                e.stopPropagation();
                e.stopImmediatePropagation();
                return;
            }
            // If form is already marked as registered, also prevent submission
            if (form.hasAttribute('data-registered')) {
                console.log('表单已注册，阻止提交'); // 调试信息
                e.stopPropagation();
                e.stopImmediatePropagation();
                return;
            }

            console.log('开始处理表单提交'); // 调试信息

            // Check if necessary functions are defined
            if (typeof validators === 'undefined' || typeof setInputStatus === 'undefined') {
                console.error('validators 或 setInputStatus 未定义，请检查 script.js 是否已加载');
                alert('页面初始化失败，请刷新页面重试');
                return;
            }

            const username = usernameInput.value.trim();
            const phone = phoneInput.value.trim();
            const email = emailInput.value.trim();
            const password = passwordInput.value;
            const confirmPassword = confirmPasswordInput.value;

            // Validate each field
            const v1 = validators.username(username);
            const v2 = validators.phone(phone);
            const v3 = validators.email(email);
            const v4 = validators.password(password);
            const same = password === confirmPassword;

            setInputStatus(usernameInput, usernameStatus, v1.ok, v1.msg);
            setInputStatus(phoneInput, phoneStatus, v2.ok, v2.msg);
            setInputStatus(emailInput, emailStatus, v3.ok, v3.msg);
            setInputStatus(passwordInput, passwordStatus, v4.ok, v4.msg);
            setInputStatus(confirmPasswordInput, confirmPasswordStatus, same, same ? '两次密码一致' : '两次密码不一致');

            if (!agreementCheckbox.checked) {
                alert('请先勾选同意用户协议和隐私政策');
                return;
            }

            // Validate verification code (local format validation, actual validation on backend)
            const emailCode = emailCodeInput.value.trim();
            const emailCodeValid = emailCode && /^\d{6}$/.test(emailCode);
            if (emailCodeInput) {
                if (emailCodeValid) {
                    setInputStatus(
                        emailCodeInput,
                        emailCodeStatus,
                        emailCodeServerValid ? true : null,
                        emailCodeServerValid ? '验证码正确' : '请输入6位数字验证码'
                    );
                } else {
                    setInputStatus(emailCodeInput, emailCodeStatus, false, '请输入6位数字验证码');
                }
            }

            // Do not require async validation to complete, backend will validate again
            if (!v1.ok || !v2.ok || !v3.ok || !v4.ok || !same || !emailCodeValid) {
                alert('请先修正表单中的红色错误项');
                return;
            }

            // Collect learning information
            const learningPreference = Array.from(
                document.querySelectorAll('input[name="learningPreference"]:checked')
            ).map((i) => i.value);
            const courseInterest = Array.from(document.querySelectorAll('input[name="courseInterest"]:checked')).map(
                (i) => i.value
            );
            const learningGoalRadio = document.querySelector('input[name="learningGoal"]:checked');
            const genderRadio = document.querySelector('input[name="gender"]:checked');

            if (!learningPreference.length || !courseInterest.length || !learningGoalRadio || !genderRadio) {
                alert('请完整选择学习偏好、课程兴趣和学习目标、性别');
                return;
            }

            // Submit registration (use FormData to support file upload)
            // Note: Use outer isSubmitting variable, do not redefine
            async function submitRegistration() {
                // Prevent duplicate submission (use outer isSubmitting variable)
                if (isSubmitting) {
                    console.log('注册请求正在处理中，请勿重复提交');
                    return;
                }

                const submitBtn = document.getElementById('submitBtn');
                const emailCode = emailCodeInput.value.trim();

                // Perform all validations first (before setting submission state)
                if (!username || !phone || !email || !password || !genderRadio || !learningGoalRadio) {
                    alert('请确保所有必填项都已填写');
                    return;
                }

                if (!emailCode) {
                    alert('请输入邮箱验证码');
                    emailCodeInput.focus();
                    return;
                }
                if (!/^\d{6}$/.test(emailCode)) {
                    alert('验证码格式不正确，请输入6位数字');
                    emailCodeInput.focus();
                    return;
                }

                if (learningPreference.length === 0) {
                    alert('请至少选择一个学习偏好');
                    return;
                }
                if (courseInterest.length === 0) {
                    alert('请至少选择一个课程兴趣');
                    return;
                }

                // Validate avatar file (if any)
                const avatarInput = document.getElementById('avatar');
                if (avatarInput && avatarInput.files && avatarInput.files[0]) {
                    const file = avatarInput.files[0];
                    const maxSize = 2 * 1024 * 1024; // 2MB
                    if (file.size > maxSize) {
                        alert('头像文件大小不能超过2MB，请选择更小的文件');
                        return;
                    }
                    const validTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/gif'];
                    const validExtensions = ['.jpg', '.jpeg', '.png', '.gif'];
                    const fileName = file.name.toLowerCase();
                    const isValidType =
                        validTypes.includes(file.type) || validExtensions.some((ext) => fileName.endsWith(ext));
                    if (!isValidType) {
                        alert('头像文件格式不支持，仅支持 JPG、JPEG、PNG、GIF 格式');
                        return;
                    }
                }

                // All validations passed, set submission state
                isSubmitting = true;
                if (submitBtn) {
                    submitBtn.disabled = true;
                    submitBtn.textContent = '注册中...';
                }

                try {
                    const formData = new FormData();
                    formData.append('username', username.trim());
                    formData.append('phone', phone.trim());
                    formData.append('email', email.trim());
                    formData.append('password', password);
                    formData.append('gender', genderRadio.value);
                    formData.append('learningGoal', learningGoalRadio.value);
                    formData.append('emailCode', emailCode);

                    // Add user role
                    const userRoleRadio = document.querySelector('input[name="userRole"]:checked');
                    if (userRoleRadio) {
                        formData.append('userRole', userRoleRadio.value);
                        // If admin is selected, attach admin invite code
                        if (userRoleRadio.value === 'ADMIN' && adminInviteInput) {
                            const invite = adminInviteInput.value.trim();
                            if (!invite) {
                                alert('请选择管理员身份时必须填写管理员邀请码');
                                isSubmitting = false;
                                if (submitBtn) {
                                    submitBtn.disabled = false;
                                    submitBtn.textContent = '注册';
                                }
                                adminInviteInput.focus();
                                return;
                            }
                            formData.append('adminInviteCode', invite);
                        }
                    }

                    learningPreference.forEach((pref) => {
                        formData.append('learningPreference', pref);
                    });
                    courseInterest.forEach((interest) => {
                        formData.append('courseInterest', interest);
                    });

                    // 添加头像文件（如果有）
                    if (avatarInput && avatarInput.files && avatarInput.files[0]) {
                        formData.append('avatar', avatarInput.files[0]);
                    }

                    // Note: When using FormData, do not manually set Content-Type, let the browser set it automatically (including boundary)
                    const resp = await axios.post(API_REGISTER, formData);

                    // axios normal response (status code 200-299) will not throw exception, handle directly here
                    if (resp.status >= 200 && resp.status < 300) {
                        const message = resp.data?.message || '注册成功，请登录';
                        // Mark as successfully processed to prevent other listeners from processing
                        window.registrationSuccess = true;
                        // Immediately disable form and buttons to prevent any subsequent submissions
                        if (form) {
                            form.setAttribute('data-registered', 'true');
                            const submitBtn = document.getElementById('submitBtn');
                            if (submitBtn) {
                                submitBtn.disabled = true;
                                submitBtn.style.pointerEvents = 'none';
                            }
                        }
                        alert(message);
                        // Immediately redirect to avoid duplicate prompts and subsequent processing
                        window.location.replace('login.html'); // 使用replace而不是href，避免返回
                        return; // 立即返回，防止后续代码执行
                    }
                } catch (err) {
                    // If already successfully processed, do not handle error again
                    if (window.registrationSuccess) {
                        return;
                    }
                    // axios only throws exception when status code is not in 200-299 range
                    console.error('注册错误详情:', err);
                    console.error('错误响应:', err.response);
                    console.error('错误响应数据:', err.response?.data);

                    // Handle error response
                    if (err.response) {
                        const errorData = err.response.data || {};
                        const errorMessage = platformError(errorData.message, '注册失败，请检查信息或稍后再试');

                        // Provide more detailed error prompts
                        if (errorMessage.includes('已被注册') || errorMessage.includes('已存在')) {
                            alert(
                                '注册失败：' +
                                    errorMessage +
                                    '\n\n请检查：\n1. 用户名是否已被使用\n2. 手机号是否已被注册\n3. 邮箱是否已被注册'
                            );
                        } else if (errorMessage.includes('不能为空') || errorMessage.includes('至少选择')) {
                            alert('注册失败：' + errorMessage + '\n\n请确保所有必填项都已正确填写');
                        } else {
                            alert('注册失败：' + errorMessage);
                        }
                    } else if (err.request) {
                        // Request was sent but no response received
                        alert('注册请求发送失败，请检查网络连接后重试');
                    } else {
                        // Other errors
                        alert('注册失败，请稍后重试');
                    }
                } finally {
                    // If successfully processed and redirected, do not reset state
                    if (window.registrationSuccess) {
                        return;
                    }
                    // Reset submission state
                    isSubmitting = false;
                    if (submitBtn) {
                        submitBtn.disabled = false;
                        submitBtn.textContent = '注册';
                    }
                }
            }

            submitRegistration();
        },
        true
    ); // 使用捕获阶段，确保优先执行，防止 script.js 中的事件先执行
})();
