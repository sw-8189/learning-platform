new Vue({
    el: '#course-workspace',
    mixins: [coursePage],
    data() {
        return {
            pageName: '在线学习',
            endpoint: '/classroom',
            backUrl: '/main.html#my-courses',
            index: 0,
            expanded: false,
            videoFailed: false,
            switching: false,
            leaving: false,
            saving: false,
            saveError: '',
            elapsed: 0,
            pendingCompletion: null,
            lastActivity: Date.now(),
            lastTick: Date.now(),
            restoring: true,
        };
    },
    computed: {
        lesson() {
            return this.chapters[this.index];
        },
        completedCount() {
            return this.chapters.filter((c) => c.completed).length;
        },
        percent() {
            return Math.floor((this.completedCount * 100) / this.chapters.length);
        },
        timeLabel() {
            const seconds = this.lesson.studySeconds + Math.floor(this.elapsed / 1000);
            return Math.floor(seconds / 60) + ' 分 ' + (seconds % 60) + ' 秒';
        },
    },
    mounted() {
        this.clock = setInterval(this.tick, 1000);
        this.timer = setInterval(this.autosave, 15000);
        for (const name of ['keydown', 'pointerdown', 'scroll'])
            window.addEventListener(name, this.activity, { passive: true });
        document.addEventListener('visibilitychange', this.visibility);
        window.addEventListener('pagehide', this.flush);
        window.addEventListener('pageshow', this.resume);
        history.scrollRestoration = 'manual';
    },
    beforeDestroy() {
        clearInterval(this.clock);
        clearInterval(this.timer);
        for (const name of ['keydown', 'pointerdown', 'scroll']) window.removeEventListener(name, this.activity);
        document.removeEventListener('visibilitychange', this.visibility);
        window.removeEventListener('pagehide', this.flush);
        window.removeEventListener('pageshow', this.resume);
    },
    methods: {
        onLoaded() {
            if (!this.chapters.length) return;
            const target = Number(courseParams.get('chapter'));
            const selected = this.chapters.findIndex((item) => item.id === target);
            // 按稳定的章节编号恢复位置；目录重新排序或章节下架后不使用旧下标。
            const latest = this.chapters.reduce(
                (best, c, i) => ((c.lastStudiedAt || '') > (this.chapters[best].lastStudiedAt || '') ? i : best),
                0
            );
            this.open(selected >= 0 ? selected : latest);
        },
        chapterState(item) {
            if (item.completed) return '已完成';
            if (item.id === this.lesson.id) return '正在学习';
            return item.lastStudiedAt ? '学习中' : '未开始';
        },
        activity() {
            this.lastActivity = Date.now();
        },
        tick() {
            const now = Date.now();
            const delta = now - this.lastTick;
            this.lastTick = now;
            if (!this.lesson || document.hidden || this.switching || this.restoring) return;
            const playing = this.$refs.video && !this.$refs.video.paused && !this.$refs.video.ended;
            // 忽略挂起的标签页及长时间无人操作的阅读页面。
            if (playing || now - this.lastActivity < 120000) this.elapsed += Math.max(0, Math.min(delta, 2000));
        },
        resume() {
            this.leaving = false;
            this.lastTick = Date.now();
        },
        visibility() {
            this.lastTick = Date.now();
            if (document.hidden) this.flush();
            else this.activity();
        },
        open(index) {
            this.restoring = true;
            this.index = index;
            this.elapsed = 0;
            this.videoFailed = false;
            this.pendingCompletion = null;
            this.saveError = '';
            this.lastTick = Date.now();
            this.activity();
            history.replaceState(null, '', '?course=' + courseId + '&chapter=' + this.lesson.id);
            this.$nextTick(() =>
                requestAnimationFrame(() => {
                    this.restoreScroll();
                    this.restoring = false;
                    this.save();
                })
            );
        },
        restoreScroll() {
            const range = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
            window.scrollTo(0, (range * this.lesson.readPercent) / 100);
        },
        restoreVideo(event) {
            const video = event.target;
            if (video !== this.$refs.video) return;
            if (this.lesson.videoSeconds > 0 && Number.isFinite(video.duration)) {
                video.currentTime = Math.min(video.duration, this.lesson.videoSeconds);
            }
        },
        seeked() {
            this.activity();
            if (this.$refs.video?.paused) this.flush();
        },
        async leave(event) {
            if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || !this.lesson) return;
            event.preventDefault();
            if (this.leaving || this.switching || this.restoring) return;
            this.leaving = true;
            this.tick();
            if (this.inFlight) await this.inFlight;
            if ((await this.save()) || confirm('最新进度未能保存，仍要离开课堂吗？')) {
                location.assign(this.backUrl);
            } else {
                this.leaving = false;
            }
        },
        async choose(index) {
            this.expanded = false;
            if (index === this.index || this.switching || this.restoring || this.leaving) return;
            this.tick();
            this.switching = true;
            try {
                if (this.inFlight) await this.inFlight;
                if (await this.save()) this.open(index);
            } finally {
                this.switching = false;
            }
        },
        async toggleComplete() {
            if (this.saving || this.switching || this.leaving) return;
            this.pendingCompletion = !this.lesson.completed;
            await this.save();
        },
        retry() {
            this.save();
        },
        autosave() {
            if (!document.hidden && !this.switching && !this.saving && this.elapsed >= 1000) this.save();
        },
        flush() {
            if (!this.lesson || this.switching || this.restoring || this.saving || this.leaving) return;
            this.save();
        },
        save() {
            if (!this.lesson || this.restoring) return Promise.resolve(false);
            if (this.inFlight) return this.inFlight;
            const lesson = this.lesson;
            const video = this.$refs.video;
            const range = document.documentElement.scrollHeight - window.innerHeight;
            const point = {
                videoSeconds:
                    video && video.readyState > 0 ? Math.max(0, Math.floor(video.currentTime)) : lesson.videoSeconds,
                readPercent:
                    range > 0
                        ? Math.max(0, Math.min(100, Math.round((100 * window.scrollY) / range)))
                        : lesson.readPercent,
                elapsedSeconds: Math.min(60, Math.floor(this.elapsed / 1000)),
                completed: this.pendingCompletion,
            };
            this.saving = true;
            this.inFlight = courseRequest('/chapters/' + lesson.id + '/progress', 'POST', point, true)
                .then(() => {
                    this.elapsed -= point.elapsedSeconds * 1000;
                    lesson.studySeconds += point.elapsedSeconds;
                    lesson.lastStudiedAt = new Date().toISOString();
                    lesson.readPercent = point.readPercent;
                    lesson.videoSeconds = point.videoSeconds;
                    if (point.completed !== null) lesson.completed = point.completed;
                    this.pendingCompletion = null;
                    this.saveError = '';
                    return true;
                })
                .catch((error) => {
                    this.saveError = error.status ? error.message : '进度暂未保存，请检查网络';
                    return false;
                })
                .finally(() => {
                    this.saving = false;
                    this.inFlight = null;
                });
            return this.inFlight;
        },
    },
});
