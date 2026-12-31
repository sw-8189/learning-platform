// 社区列表、发帖、附件与评论共享同一份帖子详情。
const communityModule = {
    data() {
        return {
            // 学习社区相关
            communityActiveTab: 'recommended', // recommended, discussion, question, experience, my-posts, my-likes, my-favorites
            communityTabs: [
                { label: '推荐', value: 'recommended' },
                { label: '讨论', value: 'discussion' },
                { label: '问答', value: 'question' },
                { label: '经验分享', value: 'experience' },
                { label: '我的帖子', value: 'my-posts' },
                { label: '我的点赞', value: 'my-likes' },
                { label: '我的收藏', value: 'my-favorites' },
            ],
            courseCategories: [
                '编程开发',
                '前端开发',
                '后端开发',
                '数据科学',
                '设计创意',
                '商业管理',
                '职业技能',
                '人工智能',
            ],
            selectedCategory: '',
            communityKeyword: '',
            communityPosts: [],
            communityPostsLoading: false,
            communityPage: 1,
            communityPageSize: 10,
            communityTotal: 0,
            showCreatePostModal: false,
            newPost: {
                title: '',
                content: '',
                type: 'discussion',
                category: '',
                courseId: null,
                tags: '',
                attachmentUrl: '',
                attachmentFileName: '',
                visibility: 'PUBLIC', // PUBLIC(公开) 或 PRIVATE(私密)
            },
            postAttachmentFile: null,
            postAttachmentName: '',
            postAttachmentError: '',
            postDetail: null,
            postDetailLoading: false,
            postComments: [],
            postCommentsLoading: false,
            newCommentContent: '',
            replyingTo: null,
            replyContent: '',
        };
    },
    computed: {
        communityTotalPages() {
            return Math.ceil(this.communityTotal / this.communityPageSize);
        },
    },
    methods: {
        getPostTypeLabel(type) {
            const typeMap = {
                discussion: '讨论',
                question: '问答',
                experience: '经验分享',
            };
            return typeMap[type] || '帖子';
        },
        // ========== 学习社区相关方法 ==========
        switchCommunityTab(tab) {
            this.communityActiveTab = tab;
            this.communityPage = 1;
            this.loadCommunityPosts(1);
        },
        selectCategory(category) {
            this.selectedCategory = this.selectedCategory === category ? '' : category;
            this.communityPage = 1;
            this.loadCommunityPosts(1);
        },
        scrollCommunityTabs(delta) {
            const el = this.$refs.communityTabs;
            if (el) {
                el.scrollBy({
                    left: delta,
                    behavior: 'smooth',
                });
            }
        },
        async loadCommunityPosts(page) {
            this.communityPostsLoading = true;
            this.communityPage = page;

            try {
                let response;

                // 我的点赞 / 我的收藏 单独接口
                if (this.communityActiveTab === 'my-likes') {
                    if (!this.token) {
                        alert('请先登录');
                        this.communityPosts = [];
                        this.communityTotal = 0;
                        return;
                    }
                    response = await axios.get('/api/community/posts/liked', {
                        params: {
                            page: this.communityPage,
                            size: this.communityPageSize,
                        },
                        headers: { Authorization: this.token },
                    });
                } else if (this.communityActiveTab === 'my-favorites') {
                    if (!this.token) {
                        alert('请先登录');
                        this.communityPosts = [];
                        this.communityTotal = 0;
                        return;
                    }
                    response = await axios.get('/api/community/posts/favorites', {
                        params: {
                            page: this.communityPage,
                            size: this.communityPageSize,
                        },
                        headers: { Authorization: this.token },
                    });
                } else {
                    let type = null;
                    let userId = null;

                    if (this.communityActiveTab === 'my-posts') {
                        userId = this.user.id;
                    } else if (this.communityActiveTab !== 'recommended') {
                        type = this.communityActiveTab;
                    }

                    const params = {
                        page: this.communityPage,
                        size: this.communityPageSize,
                        type: type,
                        category: this.selectedCategory || null,
                        keyword: this.communityKeyword || null,
                        userId: userId,
                    };

                    response = await axios.get('/api/community/posts', {
                        params: params,
                        headers: this.token ? { Authorization: this.token } : {},
                    });
                }

                this.communityPosts = response.data.records || [];
                this.communityTotal = response.data.total || 0;
            } catch (error) {
                console.error('Failed to load posts:', error);
                this.communityPosts = [];
                this.communityTotal = 0;
            } finally {
                this.communityPostsLoading = false;
            }
        },
        searchCommunityPosts() {
            this.communityPage = 1;
            this.loadCommunityPosts(1);
        },
        triggerAttachmentSelect() {
            const input = this.$refs.postAttachmentInput;
            if (input) {
                input.click();
            }
        },
        handlePostAttachmentChange(event) {
            const file = event?.target?.files?.[0];
            this.postAttachmentError = '';

            if (!file) {
                this.postAttachmentFile = null;
                this.postAttachmentName = '';
                return;
            }

            const maxSize = 10 * 1024 * 1024;
            if (file.size > maxSize) {
                this.postAttachmentError = '附件不能超过 10 MB，请重新选择。';
                this.postAttachmentFile = null;
                this.postAttachmentName = '';
                const input = this.$refs.postAttachmentInput;
                if (input) {
                    input.value = '';
                }
                return;
            }

            this.postAttachmentFile = file;
            this.postAttachmentName = file.name;
        },
        clearPostAttachment() {
            this.postAttachmentFile = null;
            this.postAttachmentName = '';
            this.postAttachmentError = '';
            const input = this.$refs.postAttachmentInput;
            if (input) {
                input.value = '';
            }
        },
        async submitPost() {
            if (!this.newPost.title || !this.newPost.content) {
                alert('请输入标题和内容');
                return;
            }

            try {
                let payload = { ...this.newPost };
                if (this.postAttachmentFile) {
                    const formData = new FormData();
                    formData.append('file', this.postAttachmentFile);
                    const uploadResp = await axios.post('/api/community/attachments', formData, {
                        headers: {
                            Authorization: this.token,
                        },
                    });
                    const url = uploadResp.data?.url;
                    if (url) {
                        payload.attachmentUrl = url;
                        payload.attachmentFileName = uploadResp.data?.fileName || this.postAttachmentName;
                    }
                } else {
                    delete payload.attachmentFileName;
                }

                await axios.post('/api/community/posts', payload, {
                    headers: { Authorization: this.token },
                });
                alert('发布成功！');
                this.showCreatePostModal = false;
                this.newPost = {
                    title: '',
                    content: '',
                    type: 'discussion',
                    category: '',
                    courseId: null,
                    tags: '',
                    attachmentUrl: '',
                    attachmentFileName: '',
                    visibility: 'PUBLIC',
                };
                this.postAttachmentFile = null;
                this.postAttachmentName = '';
                this.postAttachmentError = '';
                const fileInput = this.$refs.postAttachmentInput;
                if (fileInput) {
                    fileInput.value = '';
                }
                this.loadCommunityPosts(1);
            } catch (error) {
                console.error('Publish failed:', error);
                alert('发布失败：' + platformError(error.response?.data?.message, '请稍后重试'));
            }
        },
        async viewPostDetail(postId) {
            this.postDetailLoading = true;
            this.activeTab = 'post-detail';

            try {
                const response = await axios.get(`/api/community/posts/${postId}`, {
                    headers: this.token ? { Authorization: this.token } : {},
                });
                this.postDetail = response.data;
                await this.loadPostComments(postId);
            } catch (error) {
                console.error('Failed to load post details:', error);
                alert('加载失败，请稍后重试。');
            } finally {
                this.postDetailLoading = false;
            }
        },
        backToCommunity() {
            this.activeTab = 'community';
            this.postDetail = null;
            this.postComments = [];
            this.loadCommunityPosts(this.communityPage);
        },
        async toggleLikePost(postId, isLiked) {
            if (!this.token) {
                alert('请先登录');
                return;
            }

            try {
                if (isLiked) {
                    await axios.delete(`/api/community/posts/${postId}/like`, {
                        headers: { Authorization: this.token },
                    });
                } else {
                    await axios.post(
                        `/api/community/posts/${postId}/like`,
                        {},
                        {
                            headers: { Authorization: this.token },
                        }
                    );
                }

                // 更新本地状态
                const post = this.communityPosts.find((p) => p.id === postId);
                if (post) {
                    post.isLiked = !isLiked;
                    post.likeCount = (post.likeCount || 0) + (isLiked ? -1 : 1);
                }
                if (this.postDetail && this.postDetail.id === postId) {
                    this.postDetail.isLiked = !isLiked;
                    this.postDetail.likeCount = (this.postDetail.likeCount || 0) + (isLiked ? -1 : 1);
                }

                // 如果当前在“我点赞的”列表，取消点赞后需要刷新列表
                if (this.activeTab === 'community' && this.communityActiveTab === 'my-likes') {
                    // 先本地移除，体验更流畅
                    if (isLiked) {
                        this.communityPosts = this.communityPosts.filter((p) => p.id !== postId);
                        this.communityTotal = Math.max(0, (this.communityTotal || 1) - 1);
                    }
                    // 再从服务端刷新，保证数据一致
                    this.loadCommunityPosts(this.communityPage);
                }
            } catch (error) {
                console.error('Operation failed:', error);
            }
        },
        async toggleFavoritePost(postId, isFavorited) {
            if (!this.token) {
                alert('请先登录');
                return;
            }

            try {
                if (isFavorited) {
                    await axios.delete(`/api/community/posts/${postId}/favorite`, {
                        headers: { Authorization: this.token },
                    });
                } else {
                    await axios.post(
                        `/api/community/posts/${postId}/favorite`,
                        {},
                        {
                            headers: { Authorization: this.token },
                        }
                    );
                }

                // 更新本地状态
                const post = this.communityPosts.find((p) => p.id === postId);
                if (post) {
                    post.isFavorited = !isFavorited;
                }
                if (this.postDetail && this.postDetail.id === postId) {
                    this.postDetail.isFavorited = !isFavorited;
                }

                // 如果当前在“我的收藏”列表，取消收藏后刷新列表
                if (this.activeTab === 'community' && this.communityActiveTab === 'my-favorites') {
                    if (isFavorited) {
                        this.communityPosts = this.communityPosts.filter((p) => p.id !== postId);
                        this.communityTotal = Math.max(0, (this.communityTotal || 1) - 1);
                    }
                    this.loadCommunityPosts(this.communityPage);
                }
            } catch (error) {
                console.error('Operation failed:', error);
            }
        },
        async loadPostComments(postId) {
            this.postCommentsLoading = true;
            try {
                const response = await axios.get(`/api/community/posts/${postId}/comments`, {
                    headers: this.token ? { Authorization: this.token } : {},
                });
                this.postComments = response.data || [];
            } catch (error) {
                console.error('Failed to load comments:', error);
                this.postComments = [];
            } finally {
                this.postCommentsLoading = false;
            }
        },
        async submitComment() {
            if (!this.newCommentContent.trim()) {
                alert('请输入评论内容');
                return;
            }

            try {
                await axios.post(
                    '/api/community/comments',
                    {
                        postId: this.postDetail.id,
                        content: this.newCommentContent,
                        parentId: null,
                    },
                    {
                        headers: { Authorization: this.token },
                    }
                );
                this.newCommentContent = '';
                await this.loadPostComments(this.postDetail.id);
                this.postDetail.commentCount = (this.postDetail.commentCount || 0) + 1;
            } catch (error) {
                console.error('Failed to post comment:', error);
                alert('提交失败：' + platformError(error.response?.data?.message, '请稍后重试'));
            }
        },
        replyToComment(comment) {
            this.replyingTo = comment.id;
            this.replyContent = '';
        },
        cancelReply() {
            this.replyingTo = null;
            this.replyContent = '';
        },
        async submitReply(parentId) {
            if (!this.replyContent.trim()) {
                alert('请输入回复内容');
                return;
            }

            try {
                await axios.post(
                    '/api/community/comments',
                    {
                        postId: this.postDetail.id,
                        content: this.replyContent,
                        parentId: parentId,
                    },
                    {
                        headers: { Authorization: this.token },
                    }
                );
                this.cancelReply();
                await this.loadPostComments(this.postDetail.id);
            } catch (error) {
                console.error('Failed to post reply:', error);
                alert('提交失败：' + platformError(error.response?.data?.message, '请稍后重试'));
            }
        },
        async toggleLikeComment(commentId, isLiked) {
            if (!this.token) {
                alert('请先登录');
                return;
            }

            try {
                if (isLiked) {
                    await axios.delete(`/api/community/comments/${commentId}/like`, {
                        headers: { Authorization: this.token },
                    });
                } else {
                    await axios.post(
                        `/api/community/comments/${commentId}/like`,
                        {},
                        {
                            headers: { Authorization: this.token },
                        }
                    );
                }

                // 更新本地状态
                const updateComment = (comments) => {
                    for (let comment of comments) {
                        if (comment.id === commentId) {
                            comment.isLiked = !isLiked;
                            comment.likeCount = (comment.likeCount || 0) + (isLiked ? -1 : 1);
                            return;
                        }
                        if (comment.replies) {
                            updateComment(comment.replies);
                        }
                    }
                };
                updateComment(this.postComments);
            } catch (error) {
                console.error('Operation failed:', error);
            }
        },
        async setBestAnswer(commentId) {
            try {
                await axios.post(`/api/community/comments/${commentId}/best-answer`, null, {
                    params: { postId: this.postDetail.id },
                    headers: { Authorization: this.token },
                });
                await this.loadPostComments(this.postDetail.id);
                this.postDetail.isResolved = true;
                alert('已设为最佳答案');
            } catch (error) {
                console.error('Failed to update:', error);
                alert('操作失败：' + platformError(error.response?.data?.message, '请稍后重试'));
            }
        },
    },
};
