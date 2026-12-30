function chapterDraft(source = {}) {
    return {
        id: source.id || null,
        title: source.title || '',
        content: source.content || '',
        videoUrl: source.videoUrl || '',
        materialUrl: source.materialUrl || '',
        published: !!source.published,
    };
}

new Vue({
    el: '#course-workspace',
    mixins: [coursePage],
    data() {
        return {
            pageName: '章节管理',
            endpoint: '/chapters',
            backUrl: courseParams.get('from') === 'admin' ? '/admin.html#courses' : '/main.html#admin-courses',
            busy: false,
            indices: {},
            indexing: false,
            indexError: '',
            preview: false,
            notice: '',
            failed: false,
            form: chapterDraft(),
            snapshot: JSON.stringify(chapterDraft()),
        };
    },
    computed: {
        selectedIndex() {
            return this.indices[this.form.id];
        },
        publishedCount() {
            return this.chapters.filter((item) => item.published).length;
        },
        dirty() {
            return JSON.stringify(this.form) !== this.snapshot;
        },
        saveLabel() {
            return this.busy ? '处理中…' : this.form.published ? '保存并发布' : '保存草稿';
        },
    },
    mounted() {
        window.addEventListener('beforeunload', this.warn);
    },
    beforeDestroy() {
        window.removeEventListener('beforeunload', this.warn);
    },
    methods: {
        onLoaded() {
            this.open(this.chapters[0]);
            this.refreshIndex();
        },
        async refreshIndex(retry = false) {
            this.indexing = true;
            const request = this.indexRequest = (this.indexRequest || 0) + 1;
            try {
                const url = '/admin/courses/' + courseId + '/knowledge';
                const items = retry
                    ? await courseRequest(url + '/reindex?chapterId=' + this.form.id, 'POST')
                    : await courseRequest(url);
                if (request !== this.indexRequest) return;
                this.indices = Object.fromEntries(items.map((item) => [item.chapterId, item]));
                this.indexError = '';
            } catch (error) {
                if (request !== this.indexRequest) return;
                this.indices = {};
                this.indexError = error.status === 404 ? '' : '无法读取索引状态';
            } finally {
                if (request === this.indexRequest) this.indexing = false;
            }
        },
        warn(event) {
            if (!this.dirty) return;
            event.preventDefault();
            event.returnValue = '';
        },
        validLink(value) {
            try {
                return ['http:', 'https:'].includes(new URL(value).protocol);
            } catch {
                return false;
            }
        },
        open(item) {
            this.form = chapterDraft(item);
            this.snapshot = JSON.stringify(this.form);
            this.preview = false;
            this.notice = '';
        },
        discard() {
            return !this.dirty || confirm('有未保存的内容，确定放弃修改吗？');
        },
        create() {
            if (this.discard()) this.selectEditor();
        },
        select(item) {
            if (item.id !== this.form.id && this.discard()) this.selectEditor(item);
        },
        selectEditor(item) {
            this.open(item);
            if (matchMedia('(max-width: 760px)').matches) {
                this.$nextTick(() => document.querySelector('.editor').scrollIntoView());
            }
        },
        async change(work, message) {
            if (this.busy) return;
            this.busy = true;
            this.notice = '';
            this.failed = false;
            try {
                await work();
                await this.refreshIndex();
                this.notice = message;
            } catch (error) {
                this.failed = true;
                this.notice = error.status ? error.message : '操作失败，请检查网络后重试';
            } finally {
                this.busy = false;
            }
        },
        save() {
            const { id, ...body } = this.form;
            return this.change(
                async () => {
                    const item = await courseRequest(id ? '/chapters/' + id : '/chapters', id ? 'PUT' : 'POST', body);
                    if (id)
                        this.chapters.splice(
                            this.chapters.findIndex((c) => c.id === id),
                            1,
                            item
                        );
                    else this.chapters.push(item);
                    this.open(item);
                },
                body.published ? '章节已发布' : '草稿已保存'
            );
        },
        move(item, position) {
            return this.change(async () => {
                await courseRequest('/chapters/' + item.id + '/position?position=' + position, 'PUT');
                this.chapters.splice(this.chapters.indexOf(item), 1);
                this.chapters.splice(position - 1, 0, item);
            }, '目录顺序已更新');
        },
        remove() {
            if (!confirm('删除《' + this.form.title + '》将同时删除本章的学员进度，确定继续吗？')) return;
            return this.change(async () => {
                const index = this.chapters.findIndex((c) => c.id === this.form.id);
                await courseRequest('/chapters/' + this.form.id, 'DELETE');
                this.chapters.splice(index, 1);
                this.open(this.chapters[index] || this.chapters[index - 1]);
            }, '章节已删除');
        },
    },
});
