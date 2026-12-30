const learningTools = {
    data() {
        return {
            helpLog: [],
            helpBusy: false,
            helpError: '',
            helpQuestion: '',
            helpTopics: ['如何加入课程？', '我的连续打卡天数', '如何支付？', '修改密码'],
            helpLabels: {
                checkin: '每日学习打卡',
                mine: '我的课程',
                courses: '课程中心',
                profile: '我的信息',
                community: '学习社区',
                contact: '转人工客服',
            },
            checkout: null,
            paymentBusy: false,
        };
    },
    mounted() {
        this.dayTimer = setInterval(() => {
            if (this.checkInSummary && this.todayDate !== this.getTodayDateString() && !this.checkInLoading) {
                this.todayDate = this.getTodayDateString();
                this.loadCheckInSummary();
            }
        }, 60000);
    },
    beforeDestroy() {
        clearInterval(this.dayTimer);
    },
    methods: {
        openSupportInbox() {
            this.setMessageTab('messages');
            this.switchSubTab('profile-messages');
            this.loadConversations();
        },
        setMessageTab(tab) {
            this.messagesActiveTab = tab;
        },
        setPostEditor(visible) {
            this.showCreatePostModal = visible;
        },
        selectStudyDay(date) {
            this.selectedStudyDate = date;
        },
        fallbackAvatar(event) {
            this.useFallback(event.target, '/image/avatar/default-avatar.png');
        },
        fallbackCourse(event) {
            this.useFallback(event.target, '/image/course/frontend.jpg');
        },
        useFallback(image, path) {
            if (image.getAttribute('src') !== path) image.src = path;
        },
        clearCheckout() {
            this.checkout = null;
        },
        closeCheckout(destination) {
            this.$refs.paymentDialog.close();
            if (destination === 'support') this.switchTab(destination);
            if (destination === 'profile-course') this.switchSubTab(destination);
        },
        async askSupport(question) {
            if (!question || this.helpBusy) return;
            this.helpBusy = true;
            this.helpError = '';
            this.helpQuestion = '';
            const entry = { question, answer: '', action: '' };
            this.helpLog.push(entry);
            try {
                const result = await axios.post(
                    '/api/support/ask',
                    { question },
                    { headers: { Authorization: this.token } }
                );
                Object.assign(entry, result.data);
            } catch {
                this.helpError = '加载回答失败，请登录后重试。';
                this.helpQuestion = question;
                this.helpLog.pop();
            } finally {
                this.helpBusy = false;
                this.$nextTick(() => {
                    const thread = this.$refs.helpThread;
                    if (thread) thread.scrollTop = thread.scrollHeight;
                });
            }
        },
        helpAction({ question, action }) {
            if (action === 'contact') return this.contactSupport(question);
            if (action === 'courses') return this.switchTab('course-center');
            if (action === 'community') return this.switchTab('community');
            this.switchSubTab({ checkin: 'profile-checkin', profile: 'profile-info', mine: 'profile-course' }[action]);
        },
        async contactSupport(draft = '') {
            this.helpBusy = true;
            this.helpError = '';
            try {
                const { data } = await axios.get('/api/support/agent', { headers: { Authorization: this.token } });
                this.openMessageDialog(data.id, data.username);
                this.newMessageContent = draft || this.helpQuestion;
            } catch {
                this.helpError = '人工客服暂时不可用，请稍后重试。';
            } finally {
                this.helpBusy = false;
            }
        },
        async enrollCourse(course) {
            if (!(course.price > 0)) return this.joinCourse(course.id);
            if (this.paymentBusy) return;
            const order = {
                title: this.translateText(course.title),
                amount: course.price,
                number: '',
                url: '',
                message: '正在创建订单…',
                error: false,
                paid: false,
            };
            this.checkout = order;
            this.$refs.paymentDialog.showModal();
            this.paymentBusy = true;
            try {
                const { data } = await axios.post(
                    '/api/payments/courses/' + course.id,
                    {},
                    { headers: { Authorization: this.token } }
                );
                Object.assign(order, data);
                if (data.state === 'PAID') return this.paymentConfirmed(order);
                order.message = '请使用支付宝沙箱买家账号付款，完成后返回此处核实支付结果。';
            } catch (error) {
                order.error = true;
                order.message = platformError(error.response?.data?.message, '暂时无法发起支付，请稍后重试。');
            } finally {
                this.paymentBusy = false;
            }
        },
        async verifyPayment() {
            const order = this.checkout;
            if (this.paymentBusy || !order?.number) return;
            this.paymentBusy = true;
            order.error = false;
            order.message = '正在查询支付结果…';
            try {
                const { data } = await axios.post(
                    '/api/payments/orders/' + order.number + '/verify',
                    {},
                    { headers: { Authorization: this.token } }
                );
                if (data.state === 'PAID') return this.paymentConfirmed(order);
                if (data.state === 'CLOSED') {
                    order.url = '';
                    order.message = '订单已关闭，请重新发起支付。';
                } else {
                    order.message = '等待付款。如果已经支付，请稍后重新查询，避免重复付款。';
                }
            } catch (error) {
                order.error = true;
                order.message = platformError(error.response?.data?.message, '核实支付结果失败，请重试。');
            } finally {
                this.paymentBusy = false;
            }
        },
        paymentConfirmed(order) {
            order.paid = true;
            order.url = '';
            order.message = '已确认支付，可在“我的课程”中查看。';
            this.getUserCourses();
            if (this.courseTab === 'recommended') this.getRecommendedCourses();
        },
    },
};
