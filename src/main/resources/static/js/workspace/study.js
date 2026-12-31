// 学习统计和打卡日历使用同一账号，不在前端推算连续天数。
const studyModule = {
    data() {
        return {
            // 学习统计数据
            learningStats: null,
            learningStatsLoading: false,
            categoryChart: null,
            levelChart: null,
            checkInSummary: null,
            checkInLoading: false,
            checkInError: '',
            checkInNotice: '',
            checkInSubmitting: false,
            checkInMinutes: '',
            selectedStudyDate: '',
            checkInWeekDays: ['周一', '周二', '周三', '周四', '周五', '周六', '周日'],
            todayDate: '',
        };
    },
    computed: {
        lastStudyTime() {
            const recent = this.userCourses.find((course) => course.lastStudiedAt);
            return recent ? this.formatDate(recent.lastStudiedAt) : '暂无';
        },
        totalStudyTime() {
            const seconds = this.userCourses.reduce((sum, course) => sum + (course.studySeconds || 0), 0);
            return '累计学习 ' + this.studyTime(seconds);
        },
        checkInHeatmap() {
            return (this.checkInSummary && this.checkInSummary.heatmap) || [];
        },
        selectedStudyDay() {
            return (
                this.checkInHeatmap.find((day) => day.date === this.selectedStudyDate) ||
                this.checkInHeatmap[this.checkInHeatmap.length - 1]
            );
        },
    },
    methods: {
        refreshLearning() {
            this.getUserCourses();
            this.loadLearningStatistics();
        },
        studyTime(seconds) {
            if (seconds < 60) return seconds + ' 秒';
            const minutes = Math.floor(seconds / 60);
            return minutes < 60 ? minutes + ' 分钟' : Math.floor(minutes / 60) + ' 小时 ' + (minutes % 60) + ' 分钟';
        },
        progressPercent(course) {
            return Math.floor((course.completedCount * 100) / course.chapterCount);
        },
        progressLabel(course) {
            return course.chapterCount
                ? '已完成 ' + course.completedCount + ' / ' + course.chapterCount + ' 章'
                : '暂无已发布章节';
        },
        enrollment(id) {
            return this.userCourses.find((course) => course.id === id);
        },
        studyLabel(course) {
            if (!course?.lastStudiedAt) return '开始学习';
            return course.completedCount === course.chapterCount ? '复习课程' : '继续学习';
        },
        studyUrl(courseId, chapterId) {
            return '/classroom.html?course=' + courseId + (chapterId ? '&chapter=' + chapterId : '');
        },
        chapterUrl(courseId) {
            return '/chapters.html?course=' + courseId;
        },
        // 加载学习统计数据
        async loadLearningStatistics() {
            if (!this.token) {
                return;
            }

            this.learningStatsLoading = true;
            try {
                const response = await axios.get('/api/statistics/user/learning', {
                    headers: {
                        Authorization: this.token,
                    },
                });
                this.learningStats = response.data;

            } catch (error) {
                console.error('Failed to load learning statistics:', error);
                this.learningStats = null;
            } finally {
                this.learningStatsLoading = false;
                this.$nextTick(this.renderCharts);
            }
        },
        async loadCheckInSummary() {
            if (!this.token) {
                this.checkInError = '登录后即可打卡。';
                return;
            }

            this.checkInLoading = true;
            this.checkInError = '';
            this.checkInNotice = '';
            try {
                const response = await axios.get('/api/check-ins/summary', {
                    headers: { Authorization: this.token },
                });
                if (this.checkInSummary?.today !== response.data.today) {
                    this.selectedStudyDate = '';
                    this.checkInMinutes = '';
                }
                this.checkInSummary = response.data || null;
            } catch (error) {
                console.error('Failed to load check-in data:', error);
                this.checkInSummary = null;
                this.checkInError = platformError(error.response?.data?.message, '无法加载打卡记录，请重试。');
            } finally {
                this.checkInLoading = false;
            }
        },
        async submitStudyCheckIn() {
            if (!this.token) {
                this.checkInError = '登录后即可打卡。';
                return;
            }
            if (
                this.checkInLoading ||
                this.checkInSubmitting ||
                !this.checkInSummary ||
                this.checkInSummary.checkedToday
            ) {
                return;
            }

            this.checkInSubmitting = true;
            this.checkInError = '';
            this.checkInNotice = '';
            try {
                const payload = this.checkInMinutes === '' ? {} : { studyMinutes: this.checkInMinutes };
                const response = await axios.post('/api/check-ins/today', payload, {
                    headers: { Authorization: this.token },
                });
                this.checkInSummary = response.data || null;
                this.selectedStudyDate = response.data.today;
                this.checkInMinutes = '';
                this.checkInNotice = '打卡成功！';
            } catch (error) {
                console.error('Check-in failed:', error);
                this.checkInError = platformError(error.response?.data?.message, '打卡失败，请重试。');
            } finally {
                this.checkInSubmitting = false;
            }
        },
        getHeatmapLevel(day) {
            if (!day || !day.checked) return '';
            if (day.studyMinutes >= 60) return 'level-3';
            if (day.studyMinutes >= 30) return 'level-2';
            return 'level-1';
        },
        getHeatmapDayTitle(day) {
            if (!day) return '';
            if (day.checked && day.studyMinutes) return `${day.date}：学习 ${day.studyMinutes} 分钟`;
            return day.checked ? `${day.date}：已打卡` : `${day.date}：未打卡`;
        },
        getTodayDateString() {
            const today = new Date();
            const year = today.getFullYear();
            const month = String(today.getMonth() + 1).padStart(2, '0');
            const day = String(today.getDate()).padStart(2, '0');
            return `${year}-${month}-${day}`;
        },
        // 渲染图表
        renderCharts() {
            if (!this.learningStats || this.activeTab !== 'profile' || this.activeSubTab !== 'profile-course') return;

            if (!this.chartsAvailable) return;
            this.renderCategoryChart();

            this.renderLevelChart();
        },
        // 渲染Course Category Distribution图
        renderCategoryChart() {
            const chartDom = document.getElementById('categoryChart');
            if (!chartDom) return;

            if (this.categoryChart) {
                this.categoryChart.dispose();
            }

            this.categoryChart = echarts.init(chartDom);
            const categoryData = this.learningStats.categoryDistribution || {};
            const translatedCategoryData = Object.entries(categoryData).map(([name, value]) => ({
                name: this.translateText(name || '未分类', '未分类'),
                value,
            }));

            const option = {
                backgroundColor: 'transparent',
                color: ['#63b3ed', '#ed8936', '#48bb78', '#f56565', '#9f7aea', '#38b2ac'],
                title: {
                    text: '',
                },
                legend: {
                    type: 'scroll',
                    bottom: 0,
                    textStyle: {
                        color: '#4a5568',
                    },
                },
                tooltip: {
                    trigger: 'item',
                    formatter: '{b}: {c} ({d}%)',
                },
                series: [
                    {
                        type: 'pie',
                        radius: ['40%', '70%'],
                        center: ['50%', '44%'],
                        itemStyle: {
                            borderRadius: 10,
                            borderColor: '#fff',
                            borderWidth: 2,
                        },
                        label: {
                            show: false,
                        },
                        data: translatedCategoryData,
                    },
                ],
            };

            if (option.series[0].data.length === 0) {
                option.series[0].data = [{ name: '暂无数据', value: 0 }];
            }

            this.categoryChart.setOption(option);

        },
        // 渲染Course Difficulty Distribution图
        renderLevelChart() {
            const chartDom = document.getElementById('levelChart');
            if (!chartDom) return;

            if (this.levelChart) {
                this.levelChart.dispose();
            }

            this.levelChart = echarts.init(chartDom);
            const levelData = this.learningStats.levelDistribution || {};
            const levelNames = Object.keys(levelData).map((name) => this.translateText(name, '未知'));

            const option = {
                backgroundColor: 'transparent',
                tooltip: {
                    trigger: 'axis',
                    axisPointer: {
                        type: 'shadow',
                    },
                },
                xAxis: {
                    type: 'category',
                    data: levelNames.length > 0 ? levelNames : ['暂无数据'],
                    axisLine: { lineStyle: { color: '#cbd5e0' } },
                    axisLabel: { color: '#4a5568' },
                },
                yAxis: {
                    type: 'value',
                    axisLine: { lineStyle: { color: '#cbd5e0' } },
                    splitLine: { lineStyle: { color: '#edf2f7' } },
                    axisLabel: { color: '#4a5568' },
                },
                series: [
                    {
                        data: Object.values(levelData).length > 0 ? Object.values(levelData) : [0],
                        type: 'bar',
                        itemStyle: {
                            color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
                                { offset: 0, color: '#83bff6' },
                                { offset: 0.5, color: '#188df0' },
                                { offset: 1, color: '#188df0' },
                            ]),
                        },
                        label: {
                            show: true,
                            position: 'top',
                            color: '#2d3748',
                        },
                    },
                ],
            };

            this.levelChart.setOption(option);

        },
        disposeCharts() {
            if (this.categoryChart) {
                this.categoryChart.dispose();
                this.categoryChart = null;
            }
            if (this.levelChart) {
                this.levelChart.dispose();
                this.levelChart = null;
            }
        },
    },
    beforeDestroy() {
        this.disposeCharts();
    },
};
