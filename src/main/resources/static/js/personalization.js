const personalization = {
    data() {
        return { portrait: null, profileBusy: false, profileMessage: '' };
    },
    mounted() {
        this.syncPrivacy = (event) => {
            if (event.key === 'learning-privacy') {
                this.portrait = null;
                this.readProfile();
            }
        };
        window.addEventListener('storage', this.syncPrivacy);
    },
    beforeDestroy() {
        window.removeEventListener('storage', this.syncPrivacy);
    },
    methods: {
        topTopics(weights) {
            return Object.keys(weights).sort((a, b) => weights[b] - weights[a]).slice(0, 5).join('、');
        },
        changeConsent(event) {
            const enabled = event.target.checked;
            event.target.checked = this.portrait.enabled;
            this.readProfile('put', { enabled });
        },
        clearTopics() {
            if (confirm('永久清除已提取的提问主题？授权设置和学习进度保持不变。')) this.readProfile('delete');
        },
        async readProfile(method = 'get', data) {
            if (this.profileBusy || !this.token) return;
            this.profileBusy = true;
            this.profileMessage = '';
            try {
                const route = { get: 'learning-profile', put: 'topic-consent', delete: 'question-topics' }[method];
                const response = await axios({
                    method, url: '/api/users/me/' + route, data,
                    headers: { Authorization: this.token },
                });
                this.portrait = response.data;
                if (method !== 'get') {
                    this.profileMessage = method === 'delete' ? '提问主题已清除' : '授权设置已更新';
                    localStorage.setItem('learning-privacy', String(Date.now()));
                }
            } catch {
                this.profileMessage = method === 'get' ? '学习画像暂不可用' : '未能更新设置，请重试';
            } finally {
                this.profileBusy = false;
            }
        },
    },
};
