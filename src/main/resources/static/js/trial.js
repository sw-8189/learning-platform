new Vue({
    el: '#app',
    data: {
        error: '', trial: null, profile: null, choice: '', suggestion: '', rating: '', busy: false,
        options: { LEFT: '左侧更合适', RIGHT: '右侧更合适', TIE: '两者相当', NEITHER: '都不合适' },
        states: {
            NO_CONSENT: '未授权提问主题联动。', NO_TOPIC: '尚无可提取的提问主题。',
            NO_CANDIDATE: '没有符合条件的新课程。', WITHDRAWN: '授权或课程状态已变化，配对已失效。',
            ANSWERED: '已记录首次选择。原列表已失效。',
        },
        suggestions: ['方向匹配','难度不合适','内容重复','希望更多新方向','暂无建议'],
    },
    mounted() {
        this.refresh();
        window.addEventListener('focus', this.refresh);
        window.addEventListener('storage', this.refresh);
    },
    methods: {
        async request(path, method, body) {
            if (this.busy) return;
            this.busy = true;
            this.error = '';
            try {
                this.trial = await researchApi('study-trials' + path, method, body);
                if (this.trial.state === 'STARTED') this.profile = await researchApi('users/me/learning-profile');
            } catch (e) {
                this.error = e.message;
                this.trial = null;
            } finally { this.busy = false; }
        },
        refresh() { this.request('', 'GET'); },
        begin() { this.request('', 'POST'); },
        async consent(event) {
            const enabled = event.target.checked;
            event.target.checked = this.profile.enabled;
            if (!enabled && !confirm('关闭授权将结束此次配对，确认关闭？')) return;
            this.busy = true;
            try {
                await researchApi('users/me/topic-consent', 'PUT', { enabled });
                localStorage.setItem('learning-privacy', String(Date.now()));
            } catch (e) {
                this.error = e.message;
                return;
            } finally { this.busy = false; }
            this.refresh();
        },
        pair() {
            if (confirm('确认结束学习环节？推荐仅生成一次。')) this.request('?pair=true', 'POST');
        },
        vote() {
            if (confirm('确认提交？首次选择无法修改。')) this.request('/' + this.trial.code + '/choice', 'PUT', { choice: this.choice });
        },
        rate() {
            this.request('/' + this.trial.code + '/feedback', 'PUT', { rating: this.rating, suggestion: this.suggestion });
        },
    },
});
