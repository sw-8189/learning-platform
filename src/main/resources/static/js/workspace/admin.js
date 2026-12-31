// 管理端的用户、课程与统计视图。权限校验仍由服务端负责。
const adminModule = {
    data() {
        return {
            // 管理后台相关
            adminUsers: [],
            adminUserPage: 1,
            adminUserSize: 12,
            adminUserKeyword: '',
            adminUserTotal: 0,
            adminUsersLoading: false,
            adminCourses: [],
            adminCoursePage: 1,
            adminCourseSize: 9,
            adminCourseKeyword: '',
            adminCourseTotal: 0,
            adminCoursesLoading: false,
            adminCourseJumpPage: 1,
            showAdminCourseModal: false,
            editingAdminCourse: null,
            adminCourseForm: {
                title: '',
                description: '',
                detailDescription: '',
                category: '',
                level: '',
                teacher: '',
                teacherIntro: '',
                price: 0,
                duration: '',
                coverUrl: '',
                tags: '',
                selectedTags: [], // 用于多选标签
                courseImages: [], // 课程详情页图片数组
            },
            adminCourseCoverFile: null,
            adminCourseImageFiles: [], // 新上传的图片文件数组
            adminStatistics: null,
            adminStatisticsLoading: false,
            adminStatisticsError: '',
            adminCategoryChart: null,
            adminLevelChart: null,
            adminPreferenceChart: null,
            adminInterestChart: null,
            adminPopularCourseChart: null,
            showAnnouncementModal: false,
            announcementForm: {
                title: '',
                content: '',
            },
            announcementSending: false,
        };
    },
    computed: {
        adminUserTotalPages() {
            return Math.ceil(this.adminUserTotal / this.adminUserSize);
        },
        adminCourseTotalPages() {
            return Math.ceil(this.adminCourseTotal / this.adminCourseSize) || 1;
        },
    },
    methods: {
        // 管理员相关方法
        async loadAdminUsers(page) {
            if (page) this.adminUserPage = page;
            this.adminUsersLoading = true;
            try {
                const params = {
                    page: this.adminUserPage,
                    size: this.adminUserSize,
                };
                // 只有当关键词不为空时才添加
                if (this.adminUserKeyword && this.adminUserKeyword.trim()) {
                    params.keyword = this.adminUserKeyword.trim();
                }
                const response = await axios.get('/api/admin/users', {
                    headers: { Authorization: this.token },
                    params: params,
                });
                this.adminUsers = response.data.records || [];
                this.adminUserTotal = response.data.total || 0;
            } catch (error) {
                console.error('Failed to load users:', error);
                alert('加载用户失败：' + platformError(error.response?.data?.message, '请稍后重试'));
            } finally {
                this.adminUsersLoading = false;
            }
        },
        async loadAdminCourses(page) {
            if (page) this.adminCoursePage = page;
            this.adminCoursesLoading = true;
            try {
                const response = await axios.get('/api/admin/courses', {
                    headers: { Authorization: this.token },
                    params: {
                        page: this.adminCoursePage,
                        size: this.adminCourseSize,
                        keyword: this.adminCourseKeyword || null,
                    },
                });
                this.adminCourses = response.data.records || [];
                this.adminCourseTotal = response.data.total || 0;
                this.adminCourseJumpPage = this.adminCoursePage;
            } catch (error) {
                console.error('Failed to load courses:', error);
                alert('加载课程失败：' + platformError(error.response?.data?.message, '请稍后重试'));
            } finally {
                this.adminCoursesLoading = false;
            }
        },
        async loadAdminStatistics() {
            this.adminStatisticsLoading = true;
            this.adminStatisticsError = '';
            // 先销毁所有图表实例
            this.disposeAdminCharts();
            try {
                const response = await axios.get('/api/admin/statistics', {
                    headers: { Authorization: this.token },
                });
                this.adminStatistics = response.data;
            } catch (error) {
                console.error('Failed to load statistics:', error);
                this.adminStatisticsError = platformError(error.response?.data?.message, '统计加载失败');
                this.adminStatistics = null;
            } finally {
                this.adminStatisticsLoading = false;
                this.$nextTick(this.renderAdminCharts);
            }
        },
        disposeAdminCharts() {
            if (this.adminCategoryChart) {
                this.adminCategoryChart.dispose();
                this.adminCategoryChart = null;
            }
            if (this.adminLevelChart) {
                this.adminLevelChart.dispose();
                this.adminLevelChart = null;
            }
            if (this.adminPreferenceChart) {
                this.adminPreferenceChart.dispose();
                this.adminPreferenceChart = null;
            }
            if (this.adminInterestChart) {
                this.adminInterestChart.dispose();
                this.adminInterestChart = null;
            }
            if (this.adminPopularCourseChart) {
                this.adminPopularCourseChart.dispose();
                this.adminPopularCourseChart = null;
            }
        },
        renderAdminCharts() {
            if (!this.adminStatistics || !this.chartsAvailable || this.selectedPage !== 'admin-statistics') return;

            // 分类统计图表
            const categoryChartDom = document.getElementById('adminCategoryChart');
            if (categoryChartDom) {
                if (this.adminCategoryChart) {
                    this.adminCategoryChart.dispose();
                }
                this.adminCategoryChart = echarts.init(categoryChartDom);
                const categoryData = this.adminStatistics.categoryDistribution || {};
                const categoryEntries = Object.entries(categoryData).map(([name, value]) => [
                    this.translateText(name, '未分类'),
                    value,
                ]);
                if (categoryEntries.length > 0) {
                    const option = {
                        backgroundColor: 'transparent',
                        title: {
                            text: '课程分类分布',
                            left: 'center',
                            textStyle: { color: '#1a202c', fontSize: 16, fontWeight: 600 },
                        },
                        tooltip: { trigger: 'item', formatter: '{b}: {c} ({d}%)' },
                        legend: {
                            orient: 'vertical',
                            left: 'left',
                            top: 'middle',
                            align: 'left',
                            itemWidth: 12,
                            itemHeight: 12,
                            textStyle: { color: '#4a5568', fontSize: 12 },
                        },
                        color: ['#63b3ed', '#ed8936', '#48bb78', '#f56565', '#9f7aea', '#38b2ac'],
                        series: [
                            {
                                type: 'pie',
                                radius: ['40%', '65%'],
                                center: ['58%', '50%'],
                                roseType: 'radius',
                                avoidLabelOverlap: true,
                                itemStyle: {
                                    borderRadius: 8,
                                    borderColor: '#fff',
                                    borderWidth: 2,
                                },
                                label: {
                                    show: true,
                                    formatter: '{b}\n{c} ({d}%)',
                                    color: '#4a5568',
                                    fontSize: 12,
                                },
                                labelLine: {
                                    show: true,
                                    length: 18,
                                    length2: 14,
                                    smooth: true,
                                },
                                data: categoryEntries.map(([name, value]) => ({ name, value })),
                            },
                        ],
                    };
                    this.adminCategoryChart.setOption(option);
                } else {
                    console.warn('Category data is empty');
                }
            }

            // 难度统计图表
            const levelChartDom = document.getElementById('adminLevelChart');
            if (levelChartDom) {
                if (this.adminLevelChart) {
                    this.adminLevelChart.dispose();
                }
                this.adminLevelChart = echarts.init(levelChartDom);
                const levelData = this.adminStatistics.levelDistribution || {};
                const levelEntries = Object.entries(levelData).map(([name, value]) => [
                    this.translateText(name, '未知'),
                    value,
                ]);
                const levelKeys = levelEntries.map(([name]) => name);
                if (levelKeys.length > 0) {
                    const option = {
                        backgroundColor: 'transparent',
                        title: {
                            text: '课程难度分布',
                            left: 'center',
                            textStyle: { color: '#1a202c', fontSize: 16, fontWeight: 600 },
                        },
                        tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' } },
                        grid: { left: '10%', right: '10%', bottom: '15%', top: '20%' },
                        xAxis: {
                            type: 'category',
                            data: levelKeys,
                            axisLabel: { color: '#4a5568' },
                            axisLine: { lineStyle: { color: '#cbd5e0' } },
                        },
                        yAxis: {
                            type: 'value',
                            axisLabel: { color: '#4a5568' },
                            axisLine: { lineStyle: { color: '#cbd5e0' } },
                            splitLine: { lineStyle: { color: '#e2e8f0' } },
                        },
                        series: [
                            {
                                type: 'bar',
                                data: levelEntries.map(([, value]) => value),
                                itemStyle: {
                                    color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
                                        { offset: 0, color: 'rgba(99, 179, 237, 0.9)' },
                                        { offset: 0.5, color: 'rgba(66, 153, 225, 0.8)' },
                                        { offset: 1, color: 'rgba(49, 130, 206, 0.7)' },
                                    ]),
                                    borderRadius: [8, 8, 0, 0],
                                    shadowBlur: 10,
                                    shadowColor: 'rgba(49, 130, 206, 0.3)',
                                },
                                emphasis: {
                                    itemStyle: {
                                        color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
                                            { offset: 0, color: 'rgba(99, 179, 237, 1)' },
                                            { offset: 0.5, color: 'rgba(66, 153, 225, 0.95)' },
                                            { offset: 1, color: 'rgba(49, 130, 206, 0.85)' },
                                        ]),
                                        shadowBlur: 15,
                                        shadowColor: 'rgba(49, 130, 206, 0.5)',
                                    },
                                },
                                label: {
                                    show: true,
                                    position: 'top',
                                    color: '#1a202c',
                                    fontWeight: 600,
                                    fontSize: 12,
                                },
                            },
                        ],
                    };
                    this.adminLevelChart.setOption(option);
                } else {
                    console.warn('Difficulty data is empty');
                }
            }

            // Learning Preference Distribution
            const prefChartDom = document.getElementById('adminPreferenceChart');
            if (prefChartDom) {
                if (this.adminPreferenceChart) {
                    this.adminPreferenceChart.dispose();
                }
                this.adminPreferenceChart = echarts.init(prefChartDom);
                const prefData = this.adminStatistics.preferenceDistribution || {};
                const prefEntries = Object.entries(prefData).map(([name, value]) => [
                    this.translateText(name, '未知'),
                    value,
                ]);
                if (prefEntries.length > 0) {
                    const prefOption = {
                        backgroundColor: 'transparent',
                        title: {
                            text: '学习偏好分布',
                            left: 'center',
                            textStyle: { color: '#1a202c', fontSize: 16, fontWeight: 600 },
                        },
                        tooltip: { trigger: 'item', formatter: '{b}: {c} ({d}%)' },
                        legend: {
                            bottom: 0,
                            textStyle: { color: '#4a5568' },
                        },
                        color: ['#63b3ed', '#ed8936', '#48bb78', '#f56565', '#9f7aea'],
                        series: [
                            {
                                type: 'pie',
                                radius: ['35%', '65%'],
                                roseType: 'area',
                                label: {
                                    show: true,
                                    formatter: '{b}\n{c} ({d}%)',
                                    color: '#4a5568',
                                },
                                labelLine: { show: true },
                                data: prefEntries.map(([name, value]) => ({ name, value })),
                            },
                        ],
                    };
                    this.adminPreferenceChart.setOption(prefOption);
                } else {
                    console.warn('Learning preference data is empty');
                }
            }

            // Course Interest Distribution
            const interestChartDom = document.getElementById('adminInterestChart');
            if (interestChartDom) {
                if (this.adminInterestChart) {
                    this.adminInterestChart.dispose();
                }
                this.adminInterestChart = echarts.init(interestChartDom);
                const interestData = this.adminStatistics.interestDistribution || {};
                const interestEntries = Object.entries(interestData).map(([name, value]) => [
                    this.translateText(name, '未知'),
                    value,
                ]);
                const interestKeys = interestEntries.map(([name]) => name);
                if (interestKeys.length > 0) {
                    const interestOption = {
                        backgroundColor: 'transparent',
                        title: {
                            text: '课程兴趣分布',
                            left: 'center',
                            textStyle: { color: '#1a202c', fontSize: 16, fontWeight: 600 },
                        },
                        tooltip: { trigger: 'axis' },
                        grid: { left: '8%', right: '4%', bottom: '15%', top: '18%' },
                        xAxis: {
                            type: 'category',
                            data: interestKeys,
                            axisLabel: {
                                interval: 0,
                                rotate: 30,
                                color: '#4a5568',
                            },
                            axisLine: { lineStyle: { color: '#cbd5e0' } },
                        },
                        yAxis: {
                            type: 'value',
                            axisLabel: { color: '#4a5568' },
                            axisLine: { lineStyle: { color: '#cbd5e0' } },
                            splitLine: { lineStyle: { color: '#e2e8f0' } },
                        },
                        series: [
                            {
                                type: 'line',
                                smooth: true,
                                areaStyle: {
                                    opacity: 0.3,
                                    color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
                                        { offset: 0, color: '#63b3ed' },
                                        { offset: 1, color: '#3182ce' },
                                    ]),
                                },
                                data: interestEntries.map(([, value]) => value),
                                lineStyle: { width: 3, color: '#3182ce' },
                                symbolSize: 8,
                                symbol: 'circle',
                                itemStyle: { color: '#3182ce' },
                            },
                        ],
                    };
                    this.adminInterestChart.setOption(interestOption);
                } else {
                    console.warn('Course interest data is empty');
                }
            }

            // 热门课程 TOP5
            const popularChartDom = document.getElementById('adminPopularCourseChart');
            if (popularChartDom) {
                if (this.adminPopularCourseChart) {
                    this.adminPopularCourseChart.dispose();
                }
                this.adminPopularCourseChart = echarts.init(popularChartDom);
                const popularCourses = this.adminStatistics.popularCourses || [];
                if (popularCourses.length > 0) {
                    const popularOption = {
                        backgroundColor: 'transparent',
                        title: {
                            text: '选课人数前五名',
                            left: 'center',
                            textStyle: { color: '#1a202c', fontSize: 16, fontWeight: 600 },
                        },
                        tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' } },
                        grid: { left: '15%', right: '10%', bottom: '10%', top: '20%' },
                        xAxis: {
                            type: 'value',
                            axisLabel: { color: '#4a5568' },
                            axisLine: { lineStyle: { color: '#cbd5e0' } },
                            splitLine: { lineStyle: { color: '#e2e8f0' } },
                        },
                        yAxis: {
                            type: 'category',
                            data: popularCourses.map((c) => this.translateText(c.title, '未知课程')),
                            axisLabel: {
                                interval: 0,
                                color: '#4a5568',
                            },
                            axisLine: { lineStyle: { color: '#cbd5e0' } },
                        },
                        series: [
                            {
                                type: 'bar',
                                data: popularCourses.map((c) => c.enrollmentCount || 0),
                                itemStyle: {
                                    color: new echarts.graphic.LinearGradient(1, 0, 0, 0, [
                                        { offset: 0, color: 'rgba(99, 179, 237, 0.9)' },
                                        { offset: 0.5, color: 'rgba(66, 153, 225, 0.85)' },
                                        { offset: 1, color: 'rgba(49, 130, 206, 0.8)' },
                                    ]),
                                    borderRadius: [0, 8, 8, 0],
                                    shadowBlur: 10,
                                    shadowColor: 'rgba(49, 130, 206, 0.3)',
                                },
                                emphasis: {
                                    itemStyle: {
                                        color: new echarts.graphic.LinearGradient(1, 0, 0, 0, [
                                            { offset: 0, color: 'rgba(99, 179, 237, 1)' },
                                            { offset: 0.5, color: 'rgba(66, 153, 225, 0.95)' },
                                            { offset: 1, color: 'rgba(49, 130, 206, 0.9)' },
                                        ]),
                                        shadowBlur: 15,
                                        shadowColor: 'rgba(49, 130, 206, 0.5)',
                                    },
                                },
                                barWidth: 28,
                                label: {
                                    show: true,
                                    position: 'right',
                                    color: '#1a202c',
                                    fontWeight: 600,
                                    fontSize: 13,
                                    formatter: '{c}',
                                    padding: [0, 8, 0, 0],
                                },
                                animationDelay: function (idx) {
                                    return idx * 100;
                                },
                                animationDuration: 1000,
                            },
                        ],
                    };
                    this.adminPopularCourseChart.setOption(popularOption);
                } else {
                    console.warn('Popular course data is empty');
                }
            }
        },
        parseArray(value) {
            if (!value) return [];
            const values = Array.isArray(value) ? value : String(value).split(',');
            return values.map((v) => this.translateText(v.trim(), '标签')).filter(Boolean);
        },
        openAdminCourseEditor(course = null) {
            this.editingAdminCourse = course;
            if (course) {
                // 解析课程详情页图片
                let courseImages = [];
                if (course.courseImages) {
                    try {
                        courseImages = JSON.parse(course.courseImages);
                        if (!Array.isArray(courseImages)) {
                            courseImages = [];
                        }
                    } catch (e) {
                        courseImages = [];
                    }
                }
                this.adminCourseForm = {
                    title: this.translateText(course.title, ''),
                    description: this.translateText(course.description, this.getCourseSummary(course)),
                    detailDescription: this.translateText(course.detailDescription, ''),
                    category: this.translateText(course.category, ''),
                    level: this.translateText(course.level, ''),
                    teacher: this.translateText(course.teacher, ''),
                    teacherIntro: this.translateText(course.teacherIntro, ''),
                    price: course.price != null ? course.price : 0,
                    duration: this.formatDuration(course.duration),
                    coverUrl: course.coverUrl || '',
                    tags: course.tags ? this.parseTags(course.tags).join(',') : '',
                    selectedTags: course.tags ? this.parseTags(course.tags) : [],
                    courseImages: courseImages,
                };
            } else {
                this.adminCourseForm = {
                    title: '',
                    description: '',
                    detailDescription: '',
                    category: '',
                    level: '',
                    teacher: '',
                    teacherIntro: '',
                    price: 0,
                    duration: '',
                    coverUrl: '',
                    tags: '',
                    selectedTags: [],
                    courseImages: [],
                };
            }
            this.adminCourseCoverFile = null;
            this.adminCourseImageFiles = [];
            this.showAdminCourseModal = true;
        },
        closeAdminCourseModal() {
            this.showAdminCourseModal = false;
            this.editingAdminCourse = null;
            this.adminCourseCoverFile = null;
            this.adminCourseImageFiles = [];
        },
        handleAdminCourseCoverChange(e) {
            const file = e.target.files[0];
            if (!file) return;
            const maxSize = 2 * 1024 * 1024; // 2MB，与头像保持一致
            if (file.size > maxSize) {
                alert('封面不能超过 2 MB，请压缩后重新上传。');
                e.target.value = '';
                this.adminCourseCoverFile = null;
                this.adminCourseForm.coverUrl = '';
                return;
            }
            const validTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/gif'];
            const validExtensions = ['.jpg', '.jpeg', '.png', '.gif'];
            const fileName = file.name.toLowerCase();
            const isValidType = validTypes.includes(file.type) || validExtensions.some((ext) => file.endsWith(ext));
            if (!isValidType) {
                alert('封面仅支持 JPG、JPEG、PNG、GIF 格式。');
                e.target.value = '';
                this.adminCourseCoverFile = null;
                this.adminCourseForm.coverUrl = '';
                return;
            }
            this.adminCourseCoverFile = file;
            const reader = new FileReader();
            reader.onload = (ev) => {
                this.adminCourseForm.coverUrl = ev.target.result;
            };
            reader.readAsDataURL(file);
        },
        addCourseImage() {
            const input = this.$refs.courseImageInput;
            if (input) {
                input.click();
            }
        },
        handleCourseImageAdd(e) {
            const files = Array.from(e.target.files || []);
            if (files.length === 0) return;

            files.forEach((file) => {
                const maxSize = 2 * 1024 * 1024; // 2MB，避免超过服务器限制
                if (file.size > maxSize) {
                    alert(`图片 ${file.name} 不能超过 2 MB，请压缩后重新上传。`);
                    return;
                }
                const validTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/gif'];
                const validExtensions = ['.jpg', '.jpeg', '.png', '.gif'];
                const fileName = file.name.toLowerCase();
                const isValidType =
                    validTypes.includes(file.type) || validExtensions.some((ext) => fileName.endsWith(ext));
                if (!isValidType) {
                    alert(`图片 ${file.name} 格式不支持，仅支持 JPG、JPEG、PNG、GIF 格式。`);
                    return;
                }
                const reader = new FileReader();
                reader.onload = (ev) => {
                    const imageUrl = ev.target.result;
                    // 保存文件对象用于上传
                    const actualFileIndex = this.adminCourseImageFiles.length;
                    this.adminCourseImageFiles.push(file);
                    // 添加到图片列表，记录文件索引
                    this.adminCourseForm.courseImages.push({
                        url: imageUrl,
                        isNew: true,
                        fileIndex: actualFileIndex,
                    });
                };
                reader.readAsDataURL(file);
            });

            // 清空input以便可以重复选择同一文件
            e.target.value = '';
        },
        removeCourseImage(index) {
            if (confirm('确认删除这张图片？')) {
                // 如果是新上传的图片，也要从文件数组中移除
                const image = this.adminCourseForm.courseImages[index];
                if (image && image.isNew && image.fileIndex !== undefined) {
                    // 移除对应的文件
                    this.adminCourseImageFiles.splice(image.fileIndex, 1);
                    // 更新后续图片的fileIndex
                    for (let i = index + 1; i < this.adminCourseForm.courseImages.length; i++) {
                        const nextImg = this.adminCourseForm.courseImages[i];
                        if (
                            nextImg &&
                            nextImg.isNew &&
                            nextImg.fileIndex !== undefined &&
                            nextImg.fileIndex > image.fileIndex
                        ) {
                            nextImg.fileIndex--;
                        }
                    }
                }
                this.adminCourseForm.courseImages.splice(index, 1);
            }
        },
        replaceCourseImage(index) {
            const input = document.createElement('input');
            input.type = 'file';
            input.accept = 'image/*';
            input.onchange = (e) => {
                const file = e.target.files[0];
                if (!file) return;
                const maxSize = 2 * 1024 * 1024; // 2MB
                if (file.size > maxSize) {
                    alert('图片不能超过 2 MB，请压缩后重试。');
                    return;
                }
                const validTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/gif'];
                const validExtensions = ['.jpg', '.jpeg', '.png', '.gif'];
                const fileName = file.name.toLowerCase();
                const isValidType =
                    validTypes.includes(file.type) || validExtensions.some((ext) => fileName.endsWith(ext));
                if (!isValidType) {
                    alert('仅支持 JPG、JPEG、PNG、GIF 格式。');
                    return;
                }
                const reader = new FileReader();
                reader.onload = (ev) => {
                    const imageUrl = ev.target.result;
                    const image = this.adminCourseForm.courseImages[index];

                    // 如果是新图片，找到对应的文件并替换
                    if (image && image.isNew && image.fileIndex !== undefined) {
                        // 替换文件数组中的对应文件
                        this.adminCourseImageFiles[image.fileIndex] = file;
                    } else {
                        // 旧图片替换或新图片，在文件数组末尾添加新文件
                        const fileIndex = this.adminCourseImageFiles.length;
                        this.adminCourseImageFiles.push(file);
                        // 更新图片信息
                        this.$set(this.adminCourseForm.courseImages, index, {
                            url: imageUrl,
                            isNew: true,
                            isReplaced: image && !image.isNew,
                            fileIndex: fileIndex,
                            originalUrl: image && !image.isNew ? image.url || image : null,
                        });
                    }
                };
                reader.readAsDataURL(file);
            };
            input.click();
        },
        async saveAdminCourse() {
            if (!this.adminCourseForm.title || !this.adminCourseForm.title.trim()) {
                alert('请输入课程名称');
                return;
            }
            try {
                const form = new FormData();
                if (this.adminCourseCoverFile) {
                    form.append('cover', this.adminCourseCoverFile);
                }
                form.append('title', this.adminCourseForm.title.trim());
                if (this.adminCourseForm.description != null)
                    form.append('description', this.adminCourseForm.description);
                if (this.adminCourseForm.detailDescription != null)
                    form.append('detailDescription', this.adminCourseForm.detailDescription);
                if (this.adminCourseForm.level != null) form.append('level', this.adminCourseForm.level);
                if (this.adminCourseForm.category != null) form.append('category', this.adminCourseForm.category);
                if (this.adminCourseForm.teacher != null) form.append('teacher', this.adminCourseForm.teacher);
                if (this.adminCourseForm.teacherIntro != null)
                    form.append('teacherIntro', this.adminCourseForm.teacherIntro);
                if (this.adminCourseForm.price != null) form.append('price', this.adminCourseForm.price);
                // 将selectedTags数组转换为逗号分隔的字符串
                const tagsString =
                    this.adminCourseForm.selectedTags && this.adminCourseForm.selectedTags.length > 0
                        ? this.adminCourseForm.selectedTags.join(',')
                        : '';
                if (tagsString) form.append('tags', tagsString);
                if (this.adminCourseForm.duration != null) form.append('duration', this.adminCourseForm.duration);

                // 处理课程详情页图片
                // 先上传新图片文件，获取URL
                const finalCourseImages = [];

                for (let i = 0; i < this.adminCourseForm.courseImages.length; i++) {
                    const img = this.adminCourseForm.courseImages[i];
                    if (img.isNew || img.isReplaced) {
                        // 新图片或替换的图片，需要上传
                        const fileIndex = img.fileIndex !== undefined ? img.fileIndex : i;
                        if (fileIndex < this.adminCourseImageFiles.length) {
                            const file = this.adminCourseImageFiles[fileIndex];
                            try {
                                // 上传图片文件到社区附件接口（临时方案，后续可以创建专门的课程图片上传接口）
                                const uploadForm = new FormData();
                                uploadForm.append('file', file);
                                const uploadResponse = await axios.post('/api/community/attachments', uploadForm, {
                                    headers: { Authorization: this.token },
                                });
                                const imageUrl = uploadResponse.data?.url;
                                if (imageUrl) {
                                    // 持久化时仅保存URL字符串，便于前台解析
                                    finalCourseImages.push(imageUrl);
                                } else {
                                    console.warn(`Image ${i + 1} upload did not return a URL`);
                                }
                            } catch (error) {
                                console.error('Failed to upload course image:', error);
                                alert(`第 ${i + 1} 张图片上传失败，请重试。`);
                                // 继续处理其他图片，但不添加到最终列表
                            }
                        } else {
                            console.warn(`Image ${i + 1} file index is out of range`);
                        }
                    } else {
                        // 保留的旧图片（可能是字符串或对象）
                        const url = img && typeof img === 'object' ? img.url || img.src || img.path || '' : img;
                        if (url) {
                            finalCourseImages.push(url);
                        }
                    }
                }

                // 将图片数组序列化为JSON字符串
                if (finalCourseImages.length > 0) {
                    form.append('courseImages', JSON.stringify(finalCourseImages));
                } else {
                    form.append('courseImages', '[]');
                }

                const headers = {
                    Authorization: this.token,
                    'Content-Type': 'multipart/form-data',
                };

                if (this.editingAdminCourse) {
                    await axios.put(`/api/admin/courses/${this.editingAdminCourse.id}`, form, { headers });
                    alert('课程已保存');
                } else {
                    await axios.post('/api/admin/courses', form, { headers });
                    alert('课程已创建');
                }
                this.closeAdminCourseModal();
                const reloadPage = this.editingAdminCourse ? this.adminCoursePage : 1;
                this.adminCoursePage = reloadPage;
                this.loadAdminCourses(reloadPage);
            } catch (error) {
                console.error('Failed to save course:', error);
                alert('保存课程失败：' + platformError(error.response?.data?.message, '请稍后重试'));
            }
        },
        getAdminCoursePageNumbers() {
            const pages = [];
            const total = this.adminCourseTotalPages;
            const current = this.adminCoursePage;

            if (total <= 7) {
                for (let i = 1; i <= total; i++) pages.push(i);
            } else {
                pages.push(1);
                if (current <= 4) {
                    for (let i = 2; i <= 5; i++) pages.push(i);
                    pages.push('...');
                    pages.push(total);
                } else if (current >= total - 3) {
                    pages.push('...');
                    for (let i = total - 4; i <= total; i++) pages.push(i);
                } else {
                    pages.push('...');
                    for (let i = current - 1; i <= current + 1; i++) pages.push(i);
                    pages.push('...');
                    pages.push(total);
                }
            }
            return pages;
        },
        getAdminUserPageNumbers() {
            const pages = [];
            const total = Math.ceil(this.adminUserTotal / this.adminUserSize);
            const current = this.adminUserPage;

            if (total <= 7) {
                for (let i = 1; i <= total; i++) pages.push(i);
            } else {
                pages.push(1);
                if (current <= 4) {
                    for (let i = 2; i <= 5; i++) pages.push(i);
                    pages.push('...');
                    pages.push(total);
                } else if (current >= total - 3) {
                    pages.push('...');
                    for (let i = total - 4; i <= total; i++) pages.push(i);
                } else {
                    pages.push('...');
                    for (let i = current - 1; i <= current + 1; i++) pages.push(i);
                    pages.push('...');
                    pages.push(total);
                }
            }
            return pages;
        },
        changeAdminCoursePage(newPage) {
            if (newPage < 1 || newPage > this.adminCourseTotalPages) return;
            this.adminCoursePage = newPage;
            this.adminCourseJumpPage = newPage;
            this.loadAdminCourses(this.adminCoursePage);
        },
        jumpToAdminCoursePage() {
            if (this.adminCourseJumpPage >= 1 && this.adminCourseJumpPage <= this.adminCourseTotalPages) {
                this.changeAdminCoursePage(this.adminCourseJumpPage);
            } else {
                alert(`请输入 1 至 ${this.adminCourseTotalPages} 之间的页码`);
                this.adminCourseJumpPage = this.adminCoursePage;
            }
        },
        openAnnouncementModal() {
            this.showAnnouncementModal = true;
        },
        closeAnnouncementModal() {
            this.showAnnouncementModal = false;
        },
        async sendAnnouncement() {
            if (!this.announcementForm.title || !this.announcementForm.title.trim()) {
                alert('请输入公告标题');
                return;
            }
            if (!this.announcementForm.content || !this.announcementForm.content.trim()) {
                alert('请输入公告内容');
                return;
            }
            this.announcementSending = true;
            try {
                await axios.post(
                    '/api/admin/announcement',
                    {
                        title: this.announcementForm.title.trim(),
                        content: this.announcementForm.content.trim(),
                    },
                    {
                        headers: { Authorization: this.token },
                    }
                );
                alert('公告已发送');
                this.announcementForm = { title: '', content: '' };
                this.closeAnnouncementModal();
            } catch (error) {
                console.error('Failed to send announcement:', error);
                alert('发送公告失败：' + platformError(error.response?.data?.message, '请稍后重试'));
            } finally {
                this.announcementSending = false;
            }
        },
        confirmDeleteUser(user) {
            if (!confirm(`确定删除用户“${user.username}”吗？此操作无法撤销。`)) return;
            this.deleteUser(user.id);
        },
        async deleteUser(userId) {
            try {
                await axios.delete(`/api/admin/users/${userId}`, {
                    headers: { Authorization: this.token },
                });
                alert('已删除用户！');
                this.loadAdminUsers();
            } catch (error) {
                console.error('Failed to delete user:', error);
                alert('删除用户失败：' + platformError(error.response?.data?.message, '请稍后重试'));
            }
        },
        confirmFreezeUser(user) {
            if (!confirm(`确定冻结用户“${user.username}”吗？冻结后该用户将无法登录。`)) return;
            this.freezeUser(user.id);
        },
        async freezeUser(userId) {
            try {
                await axios.put(
                    `/api/admin/users/${userId}/freeze`,
                    {},
                    {
                        headers: { Authorization: this.token },
                    }
                );
                alert('已冻结用户！');
                this.loadAdminUsers();
            } catch (error) {
                console.error('Failed to freeze user:', error);
                alert('冻结用户失败：' + platformError(error.response?.data?.message, '请稍后重试'));
            }
        },
        confirmUnfreezeUser(user) {
            if (!confirm(`确定解冻用户“${user.username}”吗？解冻后该用户可再次登录。`)) return;
            this.unfreezeUser(user.id);
        },
        async unfreezeUser(userId) {
            try {
                await axios.put(
                    `/api/admin/users/${userId}/unfreeze`,
                    {},
                    {
                        headers: { Authorization: this.token },
                    }
                );
                alert('已解冻用户！');
                this.loadAdminUsers();
            } catch (error) {
                console.error('Failed to restore user:', error);
                alert('解冻用户失败：' + platformError(error.response?.data?.message, '请稍后重试'));
            }
        },
        confirmDeleteCourse(course) {
            if (!confirm(`确定删除课程“${this.translateText(course.title)}”吗？此操作无法撤销。`)) return;
            this.deleteCourse(course.id);
        },
        async deleteCourse(courseId) {
            try {
                const response = await axios.delete(`/api/admin/courses/${courseId}`, {
                    headers: { Authorization: this.token },
                });
                alert(response.data?.message || '课程已删除，已通知相关用户。');
                this.loadAdminCourses();
                // 如果当前用户在查看"我的课程"，刷新用户课程列表
                if (this.activeTab === 'profile' && this.activeSubTab === 'profile-course') {
                    this.getUserCourses();
                }
            } catch (error) {
                console.error('Failed to delete course:', error);
                alert('删除课程失败：' + platformError(error.response?.data?.message, '请稍后重试'));
            }
        },
    },
    beforeDestroy() {
        this.disposeAdminCharts();
    },
};
