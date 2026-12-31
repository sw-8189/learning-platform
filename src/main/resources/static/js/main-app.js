// 入口仅负责会话、跨模块导航和页面生命周期。各模块使用 Vue 的 data 工厂隔离状态。
new Vue({
    el: '#app',
    mixins: [
        accountModule, studyModule, catalogModule, communityModule,
        messagesModule, adminModule, personalization, learningTools, overviewModule,
    ],
    data() {
        return {
            token: localStorage.getItem('token'),
            activeTab: 'overview',
            activeSubTab: '',
            sidebarCollapsed: window.matchMedia('(max-width: 900px)').matches,
            trialEligible: false,
            showResearch: false,
            startupError: false,
            chartsAvailable: typeof echarts !== 'undefined',
        };
    },
    computed: {
        showingCatalog() {
            return this.activeTab === 'overview' || this.activeTab === 'course-center';
        },
        selectedPage() {
            if (['admin', 'profile'].includes(this.activeTab)) return this.activeSubTab;
            if (this.activeTab === 'post-detail') return 'community';
            if (this.activeTab === 'course-detail') {
                return this.courseDetailSource === 'my-courses' ? 'profile-course' : this.courseDetailSource;
            }
            return this.activeTab;
        },
    },
    methods: {
        async initialize() {
            if (!this.token) return location.replace('/login.html');
            this.startupError = false;
            try {
                await this.loadUserInfo();
            } catch (error) {
                if (error.response?.status === 401) return location.replace('/login.html');
                this.startupError = true;
                return;
            }
            this.startMessagePolling();
            const admin = this.user.role === 'ADMIN';
            const route = admin ? 'workspace' : 'eligible';
            axios.get('/api/study-trials/' + route, { headers: { Authorization: this.token } })
                .then(({ data }) => {
                    if (admin) this.showResearch = data === true;
                    else this.trialEligible = data === true;
                }).catch(() => {});
            if (admin) {
                this.switchSubTab(location.hash === '#admin-courses' ? 'admin-courses' : 'admin-users');
                return;
            }
            this.loadUnreadMessageCount();
            this.loadUnreadNotificationCount();
            if (location.hash === '#my-courses') this.switchSubTab('profile-course');
            else this.switchTab('overview');
        },
        // 侧边栏折叠/展开
        toggleSidebar() {
            this.sidebarCollapsed = !this.sidebarCollapsed;
        },
        scrollMainContentToTop() {
            if (window.matchMedia('(max-width: 900px)').matches) this.sidebarCollapsed = true;
            this.$nextTick(() => {
                const main = this.$refs.mainContent || document.querySelector('.main-content');
                const mainCanScroll =
                    main &&
                    main.scrollHeight > main.clientHeight + 1 &&
                    window.getComputedStyle(main).overflowY !== 'visible';

                if (mainCanScroll && typeof main.scrollTo === 'function') {
                    main.scrollTo({ top: 0, left: 0, behavior: 'smooth' });
                } else if (mainCanScroll) {
                    main.scrollTop = 0;
                }

                window.scrollTo({ top: 0, left: 0, behavior: 'smooth' });
            });
        },
        switchTab(tab) {
            if (this.activeTab === 'profile' && this.activeSubTab === 'profile-course') this.disposeCharts();
            if (this.activeTab === 'admin' && this.activeSubTab === 'admin-statistics') this.disposeAdminCharts();
            this.activeTab = tab;
            this.activeSubTab = '';
            this.scrollMainContentToTop();
            this.viewingImage = null;
            this.courseDetail = null;
            if (this.showingCatalog) {
                this.getUserCourses();
                if (tab === 'overview') {
                    this.loadCheckInSummary();
                    this.switchCourseTab('recommended');
                } else {
                    this.page = this.jumpPage = 1;
                    if (this.courseTab === 'recommended') this.getRecommendedCourses();
                    else this.queryCourses();
                }
            }
            if (tab === 'community') this.loadCommunityPosts(1);
        },
        switchSubTab(subTab) {
            this.switchTab(subTab.startsWith('admin-') ? 'admin' : 'profile');
            this.activeSubTab = subTab;
            switch (subTab) {
                case 'profile-info':
                    this.readProfile();
                    this.loadCheckInSummary();
                    break;
                case 'profile-course':
                    this.refreshLearning();
                    break;
                case 'profile-checkin':
                    this.loadCheckInSummary();
                    break;
                case 'profile-messages':
                    this.loadNotifications();
                    this.loadUnreadNotificationCount();
                    this.loadConversations();
                    this.loadUnreadMessageCount();
                    break;
                case 'admin-users': this.loadAdminUsers(); break;
                case 'admin-courses': this.loadAdminCourses(); break;
                case 'admin-statistics': this.loadAdminStatistics(); break;
            }
        },
        truncateContent(content, length) {
            if (!content) return '';
            const text = content.replace(/<[^>]*>/g, '');
            return text.length > length ? text.substring(0, length) + '...' : text;
        },
        formatTime(timeStr) {
            if (!timeStr) return '';
            const time = new Date(timeStr);
            const now = new Date();
            const diff = now - time;
            const minutes = Math.floor(diff / 60000);
            const hours = Math.floor(diff / 3600000);
            const days = Math.floor(diff / 86400000);

            if (minutes < 1) return '刚刚';
            if (minutes < 60) return minutes + ' 分钟前';
            if (hours < 24) return hours + ' 小时前';
            if (days < 7) return days + ' 天前';
            return time.toLocaleDateString('zh-CN');
        },
        formatDate(dateString) {
            if (!dateString) return '-';
            const date = new Date(dateString);
            return date.toLocaleString('zh-CN', {
                year: 'numeric',
                month: '2-digit',
                day: '2-digit',
                hour: '2-digit',
                minute: '2-digit',
            });
        },
    },
    created() {
        this.todayDate = this.getTodayDateString();
        this.initialize();
    },
    mounted() {
        const escape = event => {
            if (event.key === 'Escape') this.closeImageModal();
        };
        const restore = event => {
            // 从课堂通过浏览器后退时，恢复的页面快照尚未包含刚保存的进度。
            if (!event.persisted || this.user.role === 'ADMIN') return;
            if (this.selectedPage === 'profile-course') this.refreshLearning();
            else this.getUserCourses();
            this.loadCheckInSummary();
        };
        // 容器宽度也会随导航栏折叠变化，仅监听窗口大小会漏掉这类变化。
        const charts = new ResizeObserver(() => {
            if (this.activeSubTab === 'profile-course' && this.activeTab === 'profile') {
                this.categoryChart?.resize();
                this.levelChart?.resize();
            } else if (this.selectedPage === 'admin-statistics') {
                this.adminCategoryChart?.resize();
                this.adminLevelChart?.resize();
                this.adminPreferenceChart?.resize();
                this.adminInterestChart?.resize();
                this.adminPopularCourseChart?.resize();
            }
        });
        charts.observe(this.$refs.mainContent);
        const mobile = window.matchMedia('(max-width: 900px)');
        const resize = () => { this.sidebarCollapsed = mobile.matches; };
        mobile.addEventListener('change', resize);
        document.addEventListener('keydown', escape);
        window.addEventListener('pageshow', restore);
        this.$once('hook:beforeDestroy', () => {
            charts.disconnect();
            mobile.removeEventListener('change', resize);
            document.removeEventListener('keydown', escape);
            window.removeEventListener('pageshow', restore);
        });
    },
});
