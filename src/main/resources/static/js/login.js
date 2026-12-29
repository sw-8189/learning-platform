// ================== 登录页 ==================
(function initLoginPage() {
    const form = document.getElementById('loginForm');
    if (!form) return;

    const usernameInput = document.getElementById('loginUsername');
    const usernameStatus = document.getElementById('loginUsernameStatus');
    const passwordInput = document.getElementById('loginPassword');
    const passwordStatus = document.getElementById('loginPasswordStatus');

    // 实时校验：必填
    usernameInput &&
        usernameInput.addEventListener('input', () => {
            const value = usernameInput.value.trim();
            const ok = !!value;
            setInputStatus(usernameInput, usernameStatus, ok, ok ? '格式看起来没问题' : '用户名/手机号不能为空');
        });

    passwordInput &&
        passwordInput.addEventListener('input', () => {
            const ok = !!passwordInput.value;
            setInputStatus(passwordInput, passwordStatus, ok, ok ? '' : '密码不能为空');
        });

    form.addEventListener('submit', async (e) => {
        e.preventDefault();

        const loginId = usernameInput.value.trim();
        const password = passwordInput.value;

        if (!loginId) {
            setInputStatus(usernameInput, usernameStatus, false, '用户名/手机号不能为空');
            return;
        }
        if (!password) {
            setInputStatus(passwordInput, passwordStatus, false, '密码不能为空');
            return;
        }

        // 修复登录问题：发送正确的字段名
        const payload = {
            usernameOrPhone: loginId,
            password: password,
        };

        try {
            const resp = await axios.post(API_LOGIN, payload);
            if (resp.status >= 200 && resp.status < 300) {
                const data = resp.data || {};
                if (data.token) {
                    localStorage.setItem('token', data.token);
                }
                alert('登录成功，正在进入学习空间');
                window.location.href = 'main.html';
            } else {
                alert('登录失败，请检查账号和密码');
            }
        } catch (err) {
            console.error(err);
            alert(platformError(err.response?.data?.message, '登录失败，请检查账号和密码'));
        }
    });
})();

// ================== 登录图片容错处理 ==================
(function attachLoginImageFallback() {
    function setup() {
        const img = document.getElementById('loginHeroImage');
        if (!img) return;
        const fallback = '/image/learning-path.png'; // 使用现有的本地图片作为回退
        // 如果 src 是相对路径或可能缺失，确保以根路径开头
        if (img.getAttribute('src') && img.getAttribute('src').startsWith('image/')) {
            img.src = '/' + img.getAttribute('src');
        }
        img.addEventListener('error', function onError() {
            // 避免无限循环：如果已经是 fallback，则不再替换
            if (img.getAttribute('data-fallback-applied') === '1') return;
            img.setAttribute('data-fallback-applied', '1');
            img.src = fallback;
            img.alt = '登录界面图片（已回退）';
            img.classList.add('image-fallback');
        });
        // 如果图片加载成功，移除回退标记
        img.addEventListener('load', function onLoad() {
            if (img.getAttribute('data-fallback-applied') === '1' && img.src.indexOf('learning-path.png') === -1) {
                img.removeAttribute('data-fallback-applied');
                img.classList.remove('image-fallback');
            }
        });
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', setup);
    } else {
        setup();
    }
})();

// 密码可见性切换。
(function () {
    'use strict';

    const pwdInput = document.getElementById('loginPassword');
    const toggleBtn = document.getElementById('loginPasswordToggle');

    if (!pwdInput || !toggleBtn) return;


    toggleBtn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        const isPassword = pwdInput.getAttribute('type') === 'password';
        if (isPassword) {
            pwdInput.setAttribute('type', 'text');
            toggleBtn.classList.add('is-visible');
        } else {
            pwdInput.setAttribute('type', 'password');
            toggleBtn.classList.remove('is-visible');
        }
        pwdInput.focus();
    });
})();
