// 认证页面共用的接口路径和表单校验。
const API_BASE = '/api';
const API_REGISTER = API_BASE + '/auth/register';
const API_LOGIN = API_BASE + '/auth/login';
const API_ME = API_BASE + '/users/me';

// ================== 工具函数：表单状态 ==================
function setInputStatus(inputEl, statusEl, ok, message) {
    if (!inputEl) return;
    inputEl.classList.remove('input-error', 'input-success');
    statusEl && statusEl.classList.remove('status-error', 'status-success');

    if (ok === null) {
        if (statusEl) statusEl.textContent = '';
        return;
    }

    if (ok) {
        inputEl.classList.add('input-success');
        if (statusEl) {
            statusEl.textContent = message || '✓';
            statusEl.classList.add('status-success');
        }
    } else {
        inputEl.classList.add('input-error');
        if (statusEl) {
            statusEl.textContent = message || '请输入有效的内容';
            statusEl.classList.add('status-error');
        }
    }
}

const validators = {
    username: (value) => {
        if (!value) return { ok: false, msg: '用户名不能为空' };
        if (!/^\w{4,20}$/.test(value)) return { ok: false, msg: '4-20位，字母数字下划线' };
        return { ok: true, msg: '用户名可用' };
    },
    phone: (value) => {
        if (!value) return { ok: false, msg: '手机号不能为空' };
        if (!/^1[3-9]\d{9}$/.test(value)) return { ok: false, msg: '请输入 11 位手机号码' };
        return { ok: true, msg: '手机号格式正确' };
    },
    email: (value) => {
        if (!value) return { ok: false, msg: '邮箱不能为空' };
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) return { ok: false, msg: '邮箱格式不正确' };
        return { ok: true, msg: '邮箱格式正确' };
    },
    password: (value) => {
        if (!value) return { ok: false, msg: '密码不能为空' };
        if (value.length < 6) return { ok: false, msg: '至少 6 位' };
        if (!/[a-zA-Z]/.test(value) || !/\d/.test(value)) return { ok: false, msg: '需包含字母和数字' };
        return { ok: true, msg: '密码格式正确' };
    },
};

// ================== 首页 ==================
(function initHome() {
    const startBtn = document.getElementById('startLearningBtn');
    if (startBtn) {
        startBtn.addEventListener('click', () => {
            window.location.href = 'login.html';
        });
    }
})();

// ================== 全局图片容错处理（扫描 data-fallback 属性并统一处理） ==================
(function attachGlobalImageFallbacks() {
    function applyFallback(img) {
        if (!img) return;
        const fallback = img.getAttribute('data-fallback') || '/image/learning-path.png';
        function onError() {
            if (img.getAttribute('data-fallback-applied') === '1') return;
            img.setAttribute('data-fallback-applied', '1');
            try {
                img.src = fallback;
            } catch (e) {
                // 最后退回到空白占位
                img.removeAttribute('src');
            }
            img.classList.add('image-fallback');
        }
        function onLoad() {
            if (img.getAttribute('data-fallback-applied') === '1' && img.src.indexOf(fallback) === -1) {
                img.removeAttribute('data-fallback-applied');
                img.classList.remove('image-fallback');
            }
        }
        // 如果浏览器已绑定 error 处理且 data-fallback-applied 标记存在，不重复绑定
        img.addEventListener('error', onError);
        img.addEventListener('load', onLoad);

        // 如果 src 是类似 image/xxx 的相对路径，修正为以 /image/ 开头，避免在不同页面路径下丢失
        const src = img.getAttribute('src');
        if (src && src.startsWith('image/')) {
            img.src = '/' + src;
        }
    }

    function setup() {
        const imgs = document.querySelectorAll('img[data-fallback]');
        imgs.forEach(applyFallback);

        // 也处理一些常见没有 data-fallback 的图片（例如动态渲染的头像），为安全起见只处理常见选择器
        const potential = document.querySelectorAll(
            '.author-avatar, .conversation-avatar, .message-conversation-avatar, .comment-avatar, .reply-avatar, .notification-avatar, .message-conversation-avatar, img[alt="avatar"]'
        );
        potential.forEach((img) => {
            if (!img.getAttribute('data-fallback')) {
                img.setAttribute('data-fallback', '/image/avatar/default-avatar.png');
            }
            applyFallback(img);
        });
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', setup);
    } else {
        setup();
    }
})();
