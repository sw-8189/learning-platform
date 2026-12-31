// 课程检索、详情与选课。推荐排序和反馈由 personalization.js 负责。
const catalogModule = {
    data() {
        return {
            userCourses: [],
            chapterList: [],
            courses: [],
            courseTotal: 0,
            courseTab: 'recommended', // 'recommended' 或 'all'
            page: 1,
            size: 9,
            keyword: '',
            searchLearningPreference: '',
            searchCourseInterest: '',
            searchLearningGoal: '',
            jumpPage: 1,
            courseLoading: false,
            // 课程详情
            courseDetail: null,
            courseDetailLoading: false,
            viewingImage: null, // 确保初始化为null，避免意外显示
            courseDetailSource: 'course-center',
            enrollmentError: false,
            enrollmentReady: false,
            catalogError: '',
        };
    },
    computed: {
        totalPages() {
            return Math.ceil(this.courseTotal / this.size);
        },
    },
    methods: {
        formatPrice(value) {
            return Number(value).toFixed(2);
        },
        formatRating(value) {
            return Number(value).toFixed(1);
        },
        courseActionLabel(course) {
            return course.price > 0 ? '支付宝沙箱 · ¥' + this.formatPrice(course.price) : '免费加入';
        },
        switchCourseTab(tab) {
            if (this.courseTab !== tab) this.courses = [];
            this.courseTab = tab;
            this.page = 1;
            this.jumpPage = 1;
            this.keyword = '';
            this.searchLearningPreference = '';
            this.searchCourseInterest = '';
            this.searchLearningGoal = '';
            if (tab === 'recommended') {
                this.getRecommendedCourses();
            } else {
                this.queryCourses();
            }
        },
        async getUserCourses() {
            try {
                const response = await axios.get('/api/users/me/courses', {
                    headers: { Authorization: this.token },
                });
                this.userCourses = response.data || [];
                this.enrollmentError = false;
            } catch (error) {
                console.error('Failed to load courses:', error);
                this.enrollmentError = true;
            } finally {
                this.enrollmentReady = true;
            }
        },

        // 查询课程：注意使用 /api/courses（Controller 的映射）
        async queryCourses() {
            this.catalogError = '';
            this.courseLoading = true;
            const request = ++this.courseRequestId;
            this.rankingBatch = null;
            this.cardObserver?.disconnect();
            try {
                const response = await axios.get('/api/courses', {
                    params: {
                        page: this.page,
                        size: this.size,
                        keyword: this.keyword || null,
                        learningPreference: this.searchLearningPreference || null,
                        courseInterest: this.searchCourseInterest || null,
                        learningGoal: this.searchLearningGoal || null,
                    },
                });
                if (request !== this.courseRequestId) return;
                this.courses = response.data.records || [];
                this.courseTotal = response.data.total || 0;
            } catch (error) {
                if (request !== this.courseRequestId) return;
                console.error('Failed to query courses:', error);
                this.courses = [];
                this.courseTotal = 0;
                this.catalogError = '课程加载失败，请稍后重试';
            } finally {
                if (request === this.courseRequestId) this.courseLoading = false;
            }
        },
        searchCourses() {
            this.page = this.jumpPage = 1;
            this.queryCourses();
        },
        // 重置搜索
        resetSearch() {
            this.keyword = '';
            this.searchLearningPreference = '';
            this.searchCourseInterest = '';
            this.searchLearningGoal = '';
            this.searchCourses();
        },
        // 解析标签
        parseTags(tagsString) {
            if (!tagsString) return [];
            return tagsString
                .split(',')
                .filter((tag) => tag.trim())
                .map((tag) => this.translateText(tag.trim()));
        },
        translateText: platformText,
        getCourseSummary(course) {
            const title = this.translateText(course?.title, '本课程');
            return `通过系统讲解、练习和项目实战学习${title}。`;
        },
        formatDuration(value) {
            const raw = String(value || '');
            return raw.replace(/ hours?/, '小时').replace(/ min(utes?)?/, '分钟');
        },
        // 查看课程详情
        async viewCourseDetail(courseId, source = 'course-center') {
            if (!courseId) {
                console.error('Course ID cannot be empty');
                alert('课程编号无效');
                return;
            }
            this.scrollMainContentToTop();
            this.courseDetailLoading = true;
            this.courseDetail = null;
            this.viewingImage = null;
            this.courseDetailSource = source; // 记录来源
            this.activeTab = 'course-detail';

            try {
                const [response, outline] = await Promise.all([
                    axios.get(`/api/courses/${courseId}`, { headers: { Authorization: this.token } }),
                    axios.get(`/api/courses/${courseId}/outline`),
                ]);
                this.chapterList = outline.data;
                if (response.data) {
                    this.courseDetail = response.data;
                    if (this.activeTab === 'course-detail') {
                        axios.post('/api/users/me/views/' + courseId, {}, {
                            headers: { Authorization: this.token },
                        }).catch(() => {});
                    }
                } else {
                    throw new Error('暂无课程数据');
                }
            } catch (error) {
                console.error('Failed to load course details:', error);
                alert('无法加载课程详情：' + platformError(error.response?.data?.message, '请稍后重试'));
                // 加载失败时返回上一页
                this.backToCourseCenter();
            } finally {
                this.courseDetailLoading = false;
            }
        },
        // 返回课程中心或我的课程
        backToCourseCenter() {
            this.scrollMainContentToTop();
            if (this.courseDetailSource === 'overview') {
                this.activeTab = 'overview';
                this.getRecommendedCourses(true);
            } else if (this.courseDetailSource === 'my-courses') {
                // 从我的课程进入的，返回到我的课程
                this.activeTab = 'profile';
                this.activeSubTab = 'profile-course';
            } else if (this.courseDetailSource === 'community') {
                // 从社区进入的，返回到社区
                this.activeTab = 'community';
            } else {
                // 从课程中心进入的，返回到课程中心
                this.activeTab = 'course-center';
                if (this.courseTab === 'recommended') this.getRecommendedCourses(true);
            }
            this.courseDetail = null;
            this.viewingImage = null;
            this.courseDetailSource = 'course-center'; // 重置来源
        },
        // 解析课程图片（兼容字符串数组和对象数组）
        parseCourseImages(imagesString) {
            if (!imagesString) return [];
            const normalize = (url) => url && url.trim() && url.trim() !== 'null' && url.trim() !== 'undefined';

            try {
                const images = JSON.parse(imagesString);
                if (!Array.isArray(images)) return [];

                // 兼容两种格式：
                // 1. ["url1","url2"]
                // 2. [{ url: "url1" }, { url: "url2" }]
                const urls = images.map((img) => {
                    if (!img) return '';
                    if (typeof img === 'string') return img;
                    if (typeof img === 'object') {
                        return img.url || img.src || img.path || '';
                    }
                    return '';
                });

                return urls.filter((u) => normalize(String(u)));
            } catch (e) {
                // 如果不是JSON格式，按逗号分隔
                return imagesString.split(',').filter((img) => normalize(String(img)));
            }
        },
        // 获取星级显示
        getStars(rating) {
            if (!rating) return '-----';
            const fullStars = Math.floor(rating);
            const hasHalfStar = rating % 1 >= 0.5;
            let stars = '*'.repeat(fullStars);
            if (hasHalfStar) stars += '+';
            stars += '-'.repeat(5 - fullStars - (hasHalfStar ? 1 : 0));
            return stars;
        },
        // 查看图片
        viewImage(imageUrl) {
            // 严格验证：必须是有效的非空字符串
            if (!imageUrl || typeof imageUrl !== 'string' || !imageUrl.trim()) {
                console.warn('Invalid image URL:', imageUrl);
                return;
            }
            // 验证URL格式（必须以http://或https://开头，或者是相对路径）
            const trimmedUrl = imageUrl.trim();
            if (trimmedUrl === '' || trimmedUrl === 'null' || trimmedUrl === 'undefined') {
                console.warn('Image URL is empty or invalid:', imageUrl);
                return;
            }
            this.viewingImage = trimmedUrl;
        },
        closeImageModal() {
            this.viewingImage = null;
        },
        // 获取分页数字数组
        getPageNumbers() {
            const pages = [];
            const total = this.totalPages;
            const current = this.page;

            if (total <= 7) {
                // 如果总页数小于等于7，显示所有页码
                for (let i = 1; i <= total; i++) {
                    pages.push(i);
                }
            } else {
                // 总是显示第一页
                pages.push(1);

                if (current <= 4) {
                    // 当前页在前4页
                    for (let i = 2; i <= 5; i++) {
                        pages.push(i);
                    }
                    pages.push('...');
                    pages.push(total);
                } else if (current >= total - 3) {
                    // 当前页在后4页
                    pages.push('...');
                    for (let i = total - 4; i <= total; i++) {
                        pages.push(i);
                    }
                } else {
                    // 当前页在中间
                    pages.push('...');
                    for (let i = current - 1; i <= current + 1; i++) {
                        pages.push(i);
                    }
                    pages.push('...');
                    pages.push(total);
                }
            }
            return pages;
        },
        // 跳转到指定页面
        jumpToPage() {
            if (this.jumpPage >= 1 && this.jumpPage <= this.totalPages) {
                this.changePage(this.jumpPage);
            } else {
                alert(`请输入 1 至 ${this.totalPages} 之间的页码`);
                this.jumpPage = this.page;
            }
        },
        // 获取推荐课程
        // 检查课程是否已加入
        isCourseJoined(courseId) {
            return this.userCourses.some((course) => course.id === courseId);
        },
        // 加入课程
        async joinCourse(courseId) {
            try {
                await axios.post(
                    `/api/courses/${courseId}/join`,
                    {},
                    {
                        headers: { Authorization: this.token },
                    }
                );
                alert('已加入课程！');
                // 刷新我的课程列表以更新按钮状态
                await this.getUserCourses();
                // 如果当前在推荐课程标签，刷新推荐课程列表
                if (this.courseTab === 'recommended') {
                    await this.getRecommendedCourses();
                } else {
                    // 刷新全部课程列表
                    await this.queryCourses();
                }
            } catch (error) {
                console.error('Failed to join course:', error);
                alert('加入课程失败：' + platformError(error.response?.data?.message, '请稍后重试'));
            }
        },
        // 退选课程
        async quitCourse(courseId) {
            if (!confirm('确定要退出这门课程吗？')) {
                return;
            }
            try {
                await axios.delete(`/api/courses/${courseId}/quit`, {
                    headers: { Authorization: this.token },
                });
                alert('已退出课程！');
                // 刷新我的课程列表
                await this.getUserCourses();
                // 刷新课程中心列表
                if (this.courseTab === 'recommended') {
                    await this.getRecommendedCourses();
                } else {
                    await this.queryCourses();
                }
            } catch (error) {
                console.error('Failed to unenroll:', error);
                alert('退出课程失败：' + platformError(error.response?.data?.message, '请稍后重试'));
            }
        },
        // 切换页码
        changePage(newPage) {
            if (newPage < 1 || newPage > this.totalPages) return;
            this.page = newPage;
            this.jumpPage = newPage;
            if (this.courseTab === 'recommended') {
                this.getRecommendedCourses(true);
            } else {
                this.queryCourses();
            }
            // 不自动滚动到顶部，保持用户当前滚动位置
        },
    },
};
