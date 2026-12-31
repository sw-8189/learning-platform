// 站内通知、会话与未读轮询。
const messagesModule = {
    data() {
        return {
            notifications: [],
            unreadNotificationCount: 0,
            notificationsLoading: false,
            // 消息中心
            messagesActiveTab: 'notifications', // 'notifications' 或 'messages'
            conversations: [],
            conversationsLoading: false,
            messageSearchKeyword: '',
            messageSearchResults: [],
            unreadMessageCount: 0,
            // 私信相关
            showMessageModal: false,
            currentChatUser: {
                id: null,
                username: '',
                avatarUrl: '',
            },
            messages: [],
            messageLoading: false,
            newMessageContent: '',
            sendingMessage: false,
        };
    },
    methods: {
        async loadNotifications() {
            if (!this.token) return;
            this.notificationsLoading = true;
            try {
                const response = await axios.get('/api/community/notifications', {
                    params: { limit: 50 },
                    headers: { Authorization: this.token },
                });
                this.notifications = response.data || [];
            } catch (error) {
                console.error('Failed to load notifications:', error);
            } finally {
                this.notificationsLoading = false;
            }
        },
        async loadUnreadNotificationCount() {
            if (!this.token) return;

            try {
                const response = await axios.get('/api/community/notifications/unread-count', {
                    headers: { Authorization: this.token },
                });
                this.unreadNotificationCount = response.data.count || 0;
            } catch (error) {
                console.error('Failed to load unread notification count:', error);
            }
        },
        async markAllNotificationsRead() {
            try {
                await axios.put(
                    '/api/community/notifications/read-all',
                    {},
                    {
                        headers: { Authorization: this.token },
                    }
                );
                this.unreadNotificationCount = 0;
                this.notifications.forEach((n) => (n.isRead = true));
            } catch (error) {
                console.error('Failed to mark as read:', error);
            }
        },
        handleNotificationClick(notification) {
            if (!notification.isRead) {
                axios.put(
                    `/api/community/notifications/${notification.id}/read`,
                    {},
                    {
                        headers: { Authorization: this.token },
                    }
                );
                notification.isRead = true;
                this.unreadNotificationCount = Math.max(0, this.unreadNotificationCount - 1);
            }

            if (notification.type === 'like' || notification.type === 'comment' || notification.type === 'reply') {
                this.viewPostDetail(notification.relatedId);
                this.showNotificationPanel = false;
            } else if (notification.type === 'follow') {
                // 跳转到用户主页（如果实现了的话）
                this.showNotificationPanel = false;
            } else if (notification.type === 'announcement') {
                // 系统公告，可以显示详情
                alert(notification.content);
            }
        },
        getNotificationTypeLabel(type) {
            const typeMap = {
                like: '点赞',
                comment: '评论',
                reply: '回复',
                follow: '关注',
                best_answer: '最佳答案',
                announcement: '公告',
                default: '通知',
            };
            return typeMap[type] || '通知';
        },
        // 私信相关方法
        openMessageDialog(userId, username, avatarUrl) {
            // You cannot message yourself
            if (userId === this.user.id) {
                alert('不能给自己发送私信');
                return;
            }
            this.currentChatUser = {
                id: userId,
                username: username,
                avatarUrl: avatarUrl || '/image/avatar/default-avatar.png',
            };
            this.showMessageModal = true;
            this.messages = [];
            this.newMessageContent = '';
            // 加载消息
            this.loadMessages();
        },
        closeMessageModal() {
            this.showMessageModal = false;
            this.currentChatUser = {
                id: null,
                username: '',
                avatarUrl: '',
            };
            this.messages = [];
            this.newMessageContent = '';
        },
        async loadMessages(background = false) {
            if (!this.currentChatUser.id) return;
            const chat = this.currentChatUser;
            if (!background) this.messageLoading = true;
            try {
                const response = await axios.get(`/api/messages/conversation/${chat.id}`, {
                    headers: { Authorization: this.token },
                });
                if (this.currentChatUser !== chat || (background && (this.sendingMessage || this.messageLoading)))
                    return;
                const previousCount = this.messages.length;
                this.messages = response.data || [];
                // 标记所有未读消息为已读
                const unreadMessages = this.messages.filter((m) => !m.isRead && m.receiverId === this.user.id);
                for (const msg of unreadMessages) {
                    try {
                        await axios.put(
                            `/api/messages/${msg.id}/read`,
                            {},
                            {
                                headers: { Authorization: this.token },
                            }
                        );
                        msg.isRead = true;
                    } catch (e) {
                        console.error('Failed to mark message as read:', e);
                    }
                }
                // 刷新未读消息数
                this.loadUnreadMessageCount();
                this.loadConversations();
                if (!background || previousCount !== this.messages.length) this.$nextTick(this.scrollToBottom);
            } catch (error) {
                if (background || this.currentChatUser !== chat) return;
                console.error('Failed to load messages:', error);
                alert('加载消息失败：' + platformError(error.response?.data?.message, '请稍后重试'));
            } finally {
                if (!background && this.currentChatUser === chat) this.messageLoading = false;
            }
        },
        async sendMessage() {
            if (!this.newMessageContent.trim() || this.sendingMessage || this.messageLoading) return;
            if (!this.currentChatUser.id) return;
            const chat = this.currentChatUser;

            const content = this.newMessageContent.trim();
            this.sendingMessage = true;

            try {
                const response = await axios.post(
                    '/api/messages/send',
                    {
                        receiverId: this.currentChatUser.id,
                        content: content,
                    },
                    {
                        headers: { Authorization: this.token },
                    }
                );

                // 将新消息添加到消息列表
                if (this.currentChatUser !== chat) return;
                const newMessage = {
                    id: response.data.id,
                    senderId: this.user.id,
                    receiverId: this.currentChatUser.id,
                    content: content,
                    createTime: new Date().toISOString(),
                    isRead: false,
                };
                this.messages.push(newMessage);
                this.newMessageContent = '';

                // 刷新会话列表
                this.loadConversations();

                this.$nextTick(() => {
                    this.scrollToBottom();
                });
            } catch (error) {
                console.error('Failed to send message:', error);
                alert('发送消息失败：' + platformError(error.response?.data?.message, '请稍后重试'));
            } finally {
                this.sendingMessage = false;
            }
        },
        scrollToBottom() {
            const messageBody = this.$refs.messageBody;
            if (messageBody) {
                messageBody.scrollTop = messageBody.scrollHeight;
            }
        },
        // 消息中心相关方法
        async searchUsersForMessage() {
            if (!this.messageSearchKeyword || !this.messageSearchKeyword.trim()) {
                this.messageSearchResults = [];
                return;
            }
            try {
                let response;
                if (this.user.role === 'ADMIN') {
                    // 管理员使用管理员接口
                    response = await axios.get('/api/admin/users', {
                        headers: { Authorization: this.token },
                        params: {
                            page: 1,
                            size: 10,
                            keyword: this.messageSearchKeyword.trim(),
                        },
                    });
                    // 过滤掉自己
                    const users = response.data.records || [];
                    this.messageSearchResults = users.filter((u) => u.id !== this.user.id);
                } else {
                    // 普通用户使用用户搜索接口
                    response = await axios.get('/api/users/search', {
                        headers: { Authorization: this.token },
                        params: {
                            keyword: this.messageSearchKeyword.trim(),
                        },
                    });
                    // 过滤掉自己
                    const users = Array.isArray(response.data) ? response.data : [];
                    this.messageSearchResults = users.filter((u) => u.id !== this.user.id);
                }
            } catch (error) {
                console.error('Failed to search users:', error);
                this.messageSearchResults = [];
            }
        },
        async loadConversations() {
            if (!this.token) return;
            this.conversationsLoading = true;
            try {
                const response = await axios.get('/api/messages/conversations', {
                    headers: { Authorization: this.token },
                });
                this.conversations = response.data || [];
                // 为每个会话计算未读数量
                for (const conv of this.conversations) {
                    const otherUserId = conv.senderId === this.user.id ? conv.receiverId : conv.senderId;
                    try {
                        const msgResponse = await axios.get(`/api/messages/conversation/${otherUserId}`, {
                            headers: { Authorization: this.token },
                        });
                        const messages = msgResponse.data || [];
                        conv.unreadCount = messages.filter((m) => !m.isRead && m.receiverId === this.user.id).length;
                    } catch (e) {
                        conv.unreadCount = 0;
                    }
                }
            } catch (error) {
                console.error('Failed to load conversations:', error);
                this.conversations = [];
            } finally {
                this.conversationsLoading = false;
            }
        },
        async loadUnreadMessageCount() {
            if (!this.token) return;
            try {
                const response = await axios.get('/api/messages/unread-count', {
                    headers: { Authorization: this.token },
                });
                this.unreadMessageCount = response.data.count || 0;
            } catch (error) {
                console.error('Failed to load unread message count:', error);
            }
        },
        openConversation(conv) {
            // 确定对方用户信息
            const otherUserId = conv.senderId === this.user.id ? conv.receiverId : conv.senderId;
            const otherUsername = conv.senderId === this.user.id ? conv.receiverUsername : conv.senderUsername;
            const otherAvatarUrl = conv.senderId === this.user.id ? conv.receiverAvatarUrl : conv.senderAvatarUrl;
            this.openMessageDialog(otherUserId, otherUsername, otherAvatarUrl);
        },
        getConversationName(conv) {
            return conv.senderId === this.user.id ? conv.receiverUsername : conv.senderUsername;
        },
        getConversationAvatar(conv) {
            return conv.senderId === this.user.id ? conv.receiverAvatarUrl : conv.senderAvatarUrl;
        },
        getConversationUnreadCount(conv) {
            // 使用缓存的未读数，如果不存在则返回0
            if (!conv || !this.user) return 0;
            // 如果会话对象有unreadCount属性，直接返回
            if (conv.unreadCount !== undefined) {
                return conv.unreadCount;
            }
            // 否则返回0（会在loadConversations中更新）
            return 0;
        },
        // 定期刷新未读消息数
        startMessagePolling() {
            if (this.token) {
                const timer = setInterval(() => {
                    if (document.hidden) return;
                    if (this.showMessageModal && !this.messageLoading && !this.sendingMessage) {
                        this.loadMessages(true);
                    } else if (this.activeTab === 'profile' && this.activeSubTab === 'profile-messages') {
                        this.loadConversations();
                    }
                    if (this.activeSubTab === 'profile-messages') {
                        this.loadUnreadMessageCount();
                        this.loadUnreadNotificationCount();
                    }
                }, 30000); // Refresh every 30 seconds
                this.$once('hook:beforeDestroy', () => clearInterval(timer));
            }
        },
    },
};
