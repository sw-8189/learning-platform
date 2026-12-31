const token = localStorage.getItem('token');
if (!token) {
    window.location.href = 'login.html';
}

new Vue({
    el: '#app',
    data() {
        return {
            activeTab: 'users',
            token: token,
            showResearch: false,
            // User Management
            users: [],
            userPage: 1,
            userSize: 10,
            userKeyword: '',
            userTotal: 0,
            usersLoading: false,
            // Course Management
            courses: [],
            coursePage: 1,
            courseSize: 10,
            courseKeyword: '',
            courseTotal: 0,
            coursesLoading: false,
            showCourseModal: false,
            editingCourse: null,
            courseForm: {
                title: '',
                description: '',
                detailDescription: '',
                category: '',
                level: '',
                teacher: '',
                teacherIntro: '',
                price: 0,
                duration: '',
            },
            coverFile: null,
            // Statistics
            statistics: null,
            categoryChart: null,
            levelChart: null,
            registrationTrendChart: null,
            popularCoursesChart: null,
        };
    },
    computed: {
        userTotalPages() {
            return Math.ceil(this.userTotal / this.userSize);
        },
        courseTotalPages() {
            return Math.ceil(this.courseTotal / this.courseSize);
        },
    },
    mounted() {
        this.checkAdminPermission();
        if (location.hash === '#courses') this.switchTab('courses');
        else this.loadUsers();
    },
    methods: {
        chapterUrl(id) {
            return '/chapters.html?course=' + id + '&from=admin';
        },
        goToUserPage(page) {
            this.userPage = page;
            this.loadUsers();
        },
        goToCoursePage(page) {
            this.coursePage = page;
            this.loadCourses();
        },
        translateText: platformText,
        getCourseSummary(course) {
            const title = this.translateText(course?.title, '本课程');
            return `通过系统讲解和实践练习学习${title}。`;
        },
        async checkAdminPermission() {
            try {
                const response = await axios.get('/api/users/me', {
                    headers: { Authorization: this.token },
                });
                if (response.data.role !== 'ADMIN') {
                    alert('你没有管理员权限');
                    window.location.href = 'main.html';
                    return;
                }
                axios.get('/api/study-trials/workspace', { headers: { Authorization: this.token } })
                    .then(({ data }) => { this.showResearch = data === true; }).catch(() => {});
            } catch (error) {
                console.error('Permission verification failed:', error);
                window.location.href = 'login.html';
            }
        },
        switchTab(tab) {
            this.activeTab = tab;
            if (tab === 'users') {
                this.loadUsers();
            } else if (tab === 'courses') {
                this.loadCourses();
            } else if (tab === 'statistics') {
                this.loadStatistics();
            }
        },
        // User Management
        async loadUsers() {
            this.usersLoading = true;
            try {
                const response = await axios.get('/api/admin/users', {
                    headers: { Authorization: this.token },
                    params: {
                        page: this.userPage,
                        size: this.userSize,
                        keyword: this.userKeyword || undefined,
                    },
                });
                this.users = response.data.list || [];
                this.userTotal = response.data.total || 0;
            } catch (error) {
                console.error('Failed to load user list:', error);
                alert(platformError(error.response?.data?.message, '用户列表加载失败'));
            } finally {
                this.usersLoading = false;
            }
        },
        searchUsers() {
            this.userPage = 1;
            this.loadUsers();
        },
        prevUserPage() {
            if (this.userPage > 1) {
                this.userPage--;
                this.loadUsers();
            }
        },
        nextUserPage() {
            if (this.userPage < this.userTotalPages) {
                this.userPage++;
                this.loadUsers();
            }
        },
        confirmDeleteUser(user) {
            if (confirm(`确定删除用户“${user.username}”吗？此操作无法撤销。`)) {
                this.deleteUser(user.id);
            }
        },
        async deleteUser(userId) {
            try {
                await axios.delete(`/api/admin/users/${userId}`, {
                    headers: { Authorization: this.token },
                });
                alert('用户已删除');
                this.loadUsers();
            } catch (error) {
                console.error('Failed to delete user:', error);
                alert(platformError(error.response?.data?.message, '用户删除失败'));
            }
        },
        async freezeUser(user) {
            if (!confirm(`确定冻结用户“${user.username}”吗？`)) return;
            try {
                await axios.put(
                    `/api/admin/users/${user.id}/freeze`,
                    {},
                    {
                        headers: { Authorization: this.token },
                    }
                );
                alert('用户已冻结');
                this.loadUsers();
            } catch (error) {
                console.error('Failed to freeze user:', error);
                alert(platformError(error.response?.data?.message, '冻结失败'));
            }
        },
        async unfreezeUser(user) {
            try {
                await axios.put(
                    `/api/admin/users/${user.id}/unfreeze`,
                    {},
                    {
                        headers: { Authorization: this.token },
                    }
                );
                alert('用户已解冻');
                this.loadUsers();
            } catch (error) {
                console.error('Failed to unfreeze user:', error);
                alert(platformError(error.response?.data?.message, '解冻失败'));
            }
        },
        // Course Management
        async loadCourses() {
            this.coursesLoading = true;
            try {
                const response = await axios.get('/api/admin/courses', {
                    headers: { Authorization: this.token },
                    params: {
                        page: this.coursePage,
                        size: this.courseSize,
                        keyword: this.courseKeyword || undefined,
                    },
                });
                this.courses = response.data.list || [];
                this.courseTotal = response.data.total || 0;
            } catch (error) {
                console.error('Failed to load course list:', error);
                alert(platformError(error.response?.data?.message, '课程列表加载失败'));
            } finally {
                this.coursesLoading = false;
            }
        },
        searchCourses() {
            this.coursePage = 1;
            this.loadCourses();
        },
        prevCoursePage() {
            if (this.coursePage > 1) {
                this.coursePage--;
                this.loadCourses();
            }
        },
        nextCoursePage() {
            if (this.coursePage < this.courseTotalPages) {
                this.coursePage++;
                this.loadCourses();
            }
        },
        showAddCourseModal() {
            this.editingCourse = null;
            this.courseForm = {
                title: '',
                description: '',
                detailDescription: '',
                category: '',
                level: '',
                teacher: '',
                teacherIntro: '',
                price: 0,
                duration: '',
            };
            this.coverFile = null;
            this.showCourseModal = true;
        },
        editCourse(course) {
            this.editingCourse = course;
            this.courseForm = {
                title: this.translateText(course.title, ''),
                description: this.translateText(course.description, this.getCourseSummary(course)),
                detailDescription: this.translateText(course.detailDescription, ''),
                category: this.translateText(course.category, ''),
                level: this.translateText(course.level, ''),
                teacher: this.translateText(course.teacher, ''),
                teacherIntro: this.translateText(course.teacherIntro, ''),
                price: course.price || 0,
                duration: course.duration || '',
            };
            this.coverFile = null;
            this.showCourseModal = true;
        },
        closeCourseModal() {
            this.showCourseModal = false;
            this.editingCourse = null;
        },
        handleCoverChange(e) {
            this.coverFile = e.target.files[0];
        },
        async saveCourse() {
            const formData = new FormData();
            formData.append('title', this.courseForm.title);
            if (this.courseForm.description) formData.append('description', this.courseForm.description);
            if (this.courseForm.detailDescription)
                formData.append('detailDescription', this.courseForm.detailDescription);
            if (this.courseForm.category) formData.append('category', this.courseForm.category);
            if (this.courseForm.level) formData.append('level', this.courseForm.level);
            if (this.courseForm.teacher) formData.append('teacher', this.courseForm.teacher);
            if (this.courseForm.teacherIntro) formData.append('teacherIntro', this.courseForm.teacherIntro);
            formData.append('price', this.courseForm.price || 0);
            if (this.courseForm.duration) formData.append('duration', this.courseForm.duration);
            if (this.coverFile) formData.append('cover', this.coverFile);

            try {
                if (this.editingCourse) {
                    await axios.put(`/api/admin/courses/${this.editingCourse.id}`, formData, {
                        headers: { Authorization: this.token, 'Content-Type': 'multipart/form-data' },
                    });
                    alert('课程已更新');
                } else {
                    await axios.post('/api/admin/courses', formData, {
                        headers: { Authorization: this.token, 'Content-Type': 'multipart/form-data' },
                    });
                    alert('课程已添加');
                }
                this.closeCourseModal();
                this.loadCourses();
            } catch (error) {
                console.error('Failed to save course:', error);
                alert(platformError(error.response?.data?.message, '保存课程失败'));
            }
        },
        confirmDeleteCourse(course) {
            if (confirm(`确定删除课程“${course.title}”吗？此操作无法撤销。`)) {
                this.deleteCourse(course.id);
            }
        },
        async deleteCourse(courseId) {
            try {
                await axios.delete(`/api/admin/courses/${courseId}`, {
                    headers: { Authorization: this.token },
                });
                alert('课程已删除');
                this.loadCourses();
            } catch (error) {
                console.error('Failed to delete course:', error);
                alert(platformError(error.response?.data?.message, '删除课程失败'));
            }
        },
        // Statistics
        async loadStatistics() {
            try {
                const response = await axios.get('/api/admin/statistics', {
                    headers: { Authorization: this.token },
                });
                this.statistics = response.data;
                this.$nextTick(() => {
                    this.renderCharts();
                });
            } catch (error) {
                console.error('Failed to load statistics:', error);
                alert(platformError(error.response?.data?.message, '统计加载失败'));
            }
        },
        renderCharts() {
            if (this.statistics && this.statistics.categoryDistribution) {
                this.renderCategoryChart();
            }
            if (this.statistics && this.statistics.levelDistribution) {
                this.renderLevelChart();
            }
            if (this.statistics && this.statistics.registrationTrend) {
                this.renderRegistrationTrendChart();
            }
            if (this.statistics && this.statistics.popularCourses) {
                this.renderPopularCoursesChart();
            }
        },
        renderCategoryChart() {
            const chartDom = document.getElementById('categoryChart');
            if (!chartDom) return;
            const myChart = echarts.init(chartDom);
            const categoryDist = this.statistics.categoryDistribution || {};
            const data = Object.keys(categoryDist).map((key) => ({
                value: categoryDist[key],
                name: this.translateText(key, '未分类'),
            }));
            const option = {
                title: { text: '课程分类分布', left: 'center' },
                tooltip: { trigger: 'item' },
                series: [
                    {
                        type: 'pie',
                        data: data,
                        emphasis: {
                            itemStyle: { shadowBlur: 10, shadowOffsetX: 0, shadowColor: 'rgba(0, 0, 0, 0.5)' },
                        },
                    },
                ],
            };
            myChart.setOption(option);
            this.categoryChart = myChart;
        },
        renderLevelChart() {
            const chartDom = document.getElementById('levelChart');
            if (!chartDom) return;
            const myChart = echarts.init(chartDom);
            const levelDist = this.statistics.levelDistribution || {};
            const categories = Object.keys(levelDist).map((key) => this.translateText(key, '未知'));
            const values = Object.values(levelDist);
            const option = {
                title: { text: '课程难度分布', left: 'center' },
                tooltip: { trigger: 'axis' },
                xAxis: {
                    type: 'category',
                    data: categories,
                },
                yAxis: { type: 'value' },
                series: [
                    {
                        data: values,
                        type: 'bar',
                        itemStyle: { color: '#667eea' },
                    },
                ],
            };
            myChart.setOption(option);
            this.levelChart = myChart;
        },
        renderRegistrationTrendChart() {
            const chartDom = document.getElementById('registrationTrendChart');
            if (!chartDom) return;
            const myChart = echarts.init(chartDom);
            const trend = this.statistics.registrationTrend || [];
            const months = trend.map((item) => item.month || item.MONTH);
            const counts = trend.map((item) => item.count || item.COUNT);
            const option = {
                title: { text: '用户注册趋势', left: 'center' },
                tooltip: { trigger: 'axis' },
                xAxis: { type: 'category', data: months, axisLabel: { rotate: 45 } },
                yAxis: { type: 'value', minInterval: 1 },
                series: [
                    {
                        data: counts,
                        type: 'line',
                        smooth: true,
                        itemStyle: { color: '#48bb78' },
                        areaStyle: { color: 'rgba(72, 187, 120, 0.15)' },
                    },
                ],
            };
            myChart.setOption(option);
            this.registrationTrendChart = myChart;
        },
        renderPopularCoursesChart() {
            const chartDom = document.getElementById('popularCoursesChart');
            if (!chartDom) return;
            const myChart = echarts.init(chartDom);
            const courses = this.statistics.popularCourses || [];
            const titles = courses.map((c) => c.title).reverse();
            const counts = courses.map((c) => c.enrollmentCount).reverse();
            const option = {
                title: { text: '热门课程前五名', left: 'center' },
                tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' } },
                xAxis: { type: 'value', minInterval: 1 },
                yAxis: { type: 'category', data: titles },
                series: [
                    {
                        type: 'bar',
                        data: counts,
                        itemStyle: { color: '#ed8936' },
                        barMaxWidth: 30,
                    },
                ],
            };
            myChart.setOption(option);
            this.popularCoursesChart = myChart;
        },
        formatDate(dateStr) {
            if (!dateStr) return '-';
            const date = new Date(dateStr);
            return date.toLocaleString('zh-CN');
        },
        goBack() {
            window.location.href = 'main.html';
        },
        async logout() {
            try {
                if (this.token) {
                    await axios.post(
                        '/api/auth/logout',
                        {},
                        {
                            headers: { Authorization: this.token },
                        }
                    );
                }
            } catch (e) {
                /* ignore */
            }
            localStorage.removeItem('token');
            window.location.href = 'login.html';
        },
    },
});
