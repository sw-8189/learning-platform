// 账户资料与表单校验。保存后刷新资料，不重置用户当前打开的页面。
const accountModule = {
    data() {
        return {
            user: {},
            editUser: {},
            avatarFile: null, // 保存选中文件
            passwordForm: {
                oldPassword: '',
                newPassword: '',
                confirmPassword: '',
            },
        };
    },
    computed: {
        parsedLearningPreference() {
            const v = this.user.learningPreference;
            if (!v || v === '') return '-';
            const values = Array.isArray(v) ? v : String(v).split(',');
            return values.map((item) => this.translateText(item.trim())).join(', ');
        },
        parsedCourseInterest() {
            const v = this.user.courseInterest;
            if (!v || v === '') return '-';
            const values = Array.isArray(v) ? v : String(v).split(',');
            return values.map((item) => this.translateText(item.trim())).join(', ');
        },
    },
    methods: {
        async loadUserInfo() {
            const { data } = await axios.get('/api/users/me', { headers: { Authorization: this.token } });
            this.user = data;
            if (data.role !== 'ADMIN') {
                this.editUser = {
                    ...this.user,
                    gender: this.normalizeSelectionValue(this.user.gender),
                    learningPreference: this.normalizeSelectionList(this.user.learningPreference),
                    courseInterest: this.normalizeSelectionList(this.user.courseInterest),
                    learningGoal: this.normalizeSelectionValue(this.user.learningGoal),
                };
            }
        },
        normalizeSelectionValue(value) {
            if (value === null || value === undefined) {
                return '';
            }
            const text = String(value).trim();
            return platformText(text);
        },
        normalizeSelectionList(value) {
            if (!value) return [];
            const values = Array.isArray(value) ? value : String(value).split(',');
            return values.map((item) => this.normalizeSelectionValue(item)).filter(Boolean);
        },
        // 切换密码显示/隐藏
        togglePassword(field) {
            const input = this.$refs[field + 'Input'];
            if (input) {
                const type = input.type === 'password' ? 'text' : 'password';
                input.type = type;
            }
        },
        triggerAvatarUpload() {
            this.$refs.avatarInput.click();
        },

        handleAvatarChange(event) {
            const file = event.target.files[0];
            if (!file) return;

            // 检查文件大小（限制 2MB）
            if (file.size > 2 * 1024 * 1024) {
                alert('文件大小不能超过 2 MB');
                return;
            }

            this.avatarFile = file;

            const reader = new FileReader();
            reader.onload = (e) => {
                // 预览
                this.editUser.avatarUrl = e.target.result;
            };
            reader.readAsDataURL(file);
        },

        // 更新用户信息：若有 avatarFile，先上传得到短路径，再 PUT 更新用户信息
        async updateUserInfo() {
            try {
                let avatarPath = null;
                if (this.avatarFile) {
                    const form = new FormData();
                    form.append('avatar', this.avatarFile);
                    const res = await axios.post('/api/users/me/avatar', form, {
                        headers: {
                            Authorization: this.token,
                            'Content-Type': 'multipart/form-data',
                        },
                    });
                    avatarPath = res.data.avatarUrl; // 例如 /uploads/<file>
                }

                // 构造发送的数据：只发送必要的字段，将数组 join 为字符串
                const userData = {
                    username: this.editUser.username || this.user.username,
                    gender: this.editUser.gender || this.user.gender,
                    avatarUrl: avatarPath || this.editUser.avatarUrl || this.user.avatarUrl,
                    learningPreference: Array.isArray(this.editUser.learningPreference)
                        ? this.editUser.learningPreference.join(',')
                        : this.editUser.learningPreference || this.user.learningPreference || '',
                    courseInterest: Array.isArray(this.editUser.courseInterest)
                        ? this.editUser.courseInterest.join(',')
                        : this.editUser.courseInterest || this.user.courseInterest || '',
                    learningGoal: this.editUser.learningGoal || this.user.learningGoal || '',
                };

                // 移除空字符串字段，减少请求体大小
                Object.keys(userData).forEach((key) => {
                    if (userData[key] === null || userData[key] === undefined || userData[key] === '') {
                        delete userData[key];
                    }
                });

                await axios.put('/api/users/me', userData, {
                    headers: { Authorization: this.token },
                });

                // 更新展示用户信息：确保展示字段是字符串（便于 parsed\* 处理）
                this.user = {
                    ...this.user,
                    ...userData,
                    // 保证展示为字符串（防止直接展示数组）
                    learningPreference: userData.learningPreference,
                    courseInterest: userData.courseInterest,
                    avatarUrl: userData.avatarUrl,
                };

                // 更新编辑表单中的头像预览，使用服务器返回的路径（而不是base64）
                if (avatarPath) {
                    this.editUser.avatarUrl = avatarPath;
                }

                alert('个人信息已更新！');
                // 重新加载用户信息以确保所有数据都是最新的
                await this.loadUserInfo();
                // 清空临时文件
                this.avatarFile = null;
            } catch (error) {
                console.error('Failed to update profile:', error);
                alert('更新个人信息失败：' + platformError(error.response?.data?.message, '请稍后重试'));
            }
        },

        async updatePassword() {
            if (
                !this.passwordForm.oldPassword ||
                !this.passwordForm.newPassword ||
                !this.passwordForm.confirmPassword
            ) {
                alert('请填写所有密码字段');
                return;
            }

            if (this.passwordForm.newPassword !== this.passwordForm.confirmPassword) {
                alert('两次输入的新密码不一致');
                return;
            }

            // 与注册时保持一致的密码验证逻辑：至少6位，需同时包含字母和数字
            const newPwd = this.passwordForm.newPassword;
            if (newPwd.length < 6) {
                alert('新密码至少需要 6 位');
                return;
            }

            if (!/[a-zA-Z]/.test(newPwd) || !/\d/.test(newPwd)) {
                alert('新密码需同时包含字母和数字');
                return;
            }

            try {
                await axios.put(
                    '/api/users/me/password',
                    {
                        oldPassword: this.passwordForm.oldPassword,
                        newPassword: this.passwordForm.newPassword,
                    },
                    {
                        headers: { Authorization: this.token },
                    }
                );

                alert('密码修改成功！');
                this.passwordForm = {
                    oldPassword: '',
                    newPassword: '',
                    confirmPassword: '',
                };
            } catch (error) {
                console.error('Failed to change password:', error);
                alert('修改密码失败：' + platformError(error.response?.data?.message, '请稍后重试'));
            }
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
                // Ignore logout errors
            }
            localStorage.removeItem('token');
            window.location.href = 'login.html';
        },
    },
};
