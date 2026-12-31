const personalization = {
    data() {
        return {
            portrait: null, profileBusy: false, profileMessage: '',
            rankingBatch: null, rankingMessage: '', courseRequestId: 0,
        };
    },
    mounted() {
        this.syncPrivacy = (event) => {
            if (event.key === 'learning-privacy') {
                this.invalidateRanking();
                this.portrait = null;
                this.readProfile();
            }
        };
        window.addEventListener('storage', this.syncPrivacy);
        this.visibilityChanged = () => {
            if (document.hidden) return;
            if (this.showingCatalog && this.courseTab === 'recommended') {
                this.getRecommendedCourses(true);
            } else if (this.activeTab === 'profile' && this.activeSubTab === 'profile-info') this.readProfile();
        };
        document.addEventListener('visibilitychange', this.visibilityChanged);
    },
    beforeDestroy() {
        this.cardObserver?.disconnect();
        document.removeEventListener('visibilitychange', this.visibilityChanged);
        window.removeEventListener('storage', this.syncPrivacy);
    },
    methods: {
        invalidateRanking() {
            this.rankingBatch = null;
            this.cardObserver?.disconnect();
            if (this.courseTab !== 'recommended') return;
            this.courseRequestId++;
            this.courses = [];
            this.courseTotal = 0;
            if (this.showingCatalog) this.getRecommendedCourses();
        },
        async getRecommendedCourses(reuse = false) {
            const request = ++this.courseRequestId;
            const headers = { Authorization: this.token };
            const batchId = reuse ? this.rankingBatch : null;
            this.cardObserver?.disconnect();
            this.rankingMessage = '';
            this.courseLoading = true;
            if (!reuse) {
                this.rankingBatch = null;
                this.courses = [];
            }
            try {
                const { data } = await axios.get('/api/users/me/recommendations', {
                    headers, params: { page: this.page, size: this.size, batchId },
                });
                if (request !== this.courseRequestId) return;
                this.rankingBatch = data.batchId;
                this.courses = data.records.map(item => ({ ...item.course, reason: item.reason, rank: item.rank }));
                this.courseTotal = data.total;
                this.page = this.jumpPage = data.page;
                this.$nextTick(() => this.observeCourses(data.batchId));
            } catch (error) {
                if (request !== this.courseRequestId) return;
                this.rankingBatch = null;
                if (error.response?.status === 404 && batchId) return this.getRecommendedCourses();
                this.courses = [];
                this.courseTotal = 0;
                if (error.response?.status === 404) {
                    try {
                        const params = { page: this.page, size: this.size };
                        const { data } = await axios.get('/api/courses/recommended', { headers, params });
                        if (request !== this.courseRequestId) return;
                        this.courses = data.records;
                        this.courseTotal = data.total;
                        return;
                    } catch {
                        if (request !== this.courseRequestId) return;
                    }
                }
                this.rankingMessage = '推荐暂时不可用，请稍后重试';
            } finally {
                if (request === this.courseRequestId) this.courseLoading = false;
            }
        },
        observeCourses(batch) {
            if (!window.IntersectionObserver || batch !== this.rankingBatch) return;
            this.cardObserver?.disconnect();
            this.cardObserver = new IntersectionObserver((entries, observer) => {
                if (document.hidden || !this.showingCatalog || batch !== this.rankingBatch) return;
                for (const entry of entries) {
                    if (entry.intersectionRatio < 0.4) continue;
                    observer.unobserve(entry.target);
                    this.sendRankingEvent(Number(entry.target.dataset.recommendation), 'impression');
                }
            }, { threshold: 0.4 });
            for (const el of this.$el.querySelectorAll('[data-recommendation]')) this.cardObserver.observe(el);
        },
        async sendRankingEvent(courseId, type) {
            const batch = this.rankingBatch;
            if (!batch || this.courseTab !== 'recommended') return;
            try {
                await axios.post('/api/recommendations/' + batch + '/events', { courseId, type }, {
                    headers: { Authorization: this.token },
                });
                if (type === 'dismiss' && batch === this.rankingBatch) await this.getRecommendedCourses(true);
            } catch {
                if (type === 'dismiss') this.rankingMessage = '未能保存反馈，请刷新推荐后重试';
            }
        },
        openRecommendation(course) {
            if (course.reason) this.sendRankingEvent(course.id, 'click');
            this.viewCourseDetail(course.id, this.activeTab);
        },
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
                    this.invalidateRanking();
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
