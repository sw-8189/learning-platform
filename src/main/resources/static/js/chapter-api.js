// 两个独立页面共用课程上下文。服务端仍会按令牌核对管理权限和选课关系。
const courseParams = new URLSearchParams(location.search);
const courseId = Number(courseParams.get('course'));
const courseRoot = '/api/courses/' + courseId;
const courseToken = localStorage.getItem('token');

async function courseRequest(path, method = 'GET', data, keepalive = false) {
    if (!courseToken) throw Object.assign(new Error('请先登录'), { status: 401 });
    if (!Number.isSafeInteger(courseId) || courseId < 1) throw new Error('课程编号无效');
    const response = await fetch((path.startsWith('/admin/') || path.startsWith('/tutor/') || path.startsWith('/study-trials')) ? '/api' + path : courseRoot + path, {
        method,
        keepalive,
        headers: { Authorization: courseToken, 'Content-Type': 'application/json' },
        body: data === undefined ? undefined : JSON.stringify(data),
    });
    if (response.status === 204) return null;
    const result = await response.json().catch(() => null);
    if (!response.ok) {
        const message = response.status === 401 ? '登录已失效，请重新登录' : result?.message || '请求失败，请稍后重试';
        throw Object.assign(new Error(message), { status: response.status });
    }
    if (result === null) throw new Error('未找到课程');
    return result;
}

// 只识别二级标题和围栏代码。所有内容均交给 Vue 创建文本节点，包括讲义中的 HTML 示例。
Vue.component('lesson-notes', {
    props: { content: { type: String, required: true } },
    computed: {
        blocks() {
            let offset = 0;
            return this.content
                .split(/^```[\w-]*\r?\n([\s\S]*?)\r?\n```[ \t]*\r?$/gm)
                .flatMap((part, index) => {
                    if (index % 2) return [{ tag: 'pre', text: part }];
                    return part.split(/\r?\n(?:[ \t]*\r?\n)+/).map((paragraph) => {
                        const text = paragraph.trim();
                        if (/^## [^\r\n]+$/.test(text)) return { tag: 'h3', text: text.slice(3) };
                        return { tag: 'p', text };
                    });
                })
                .filter((block) => block.text)
                .map((block) => {
                    const raw = block.tag === 'h3' ? '## ' + block.text : block.text;
                    const start = this.content.indexOf(raw, offset);
                    offset = start + raw.length;
                    return { ...block, start };
                });
        },
    },
    render(h) {
        return h(
            'div',
            { class: 'prose' },
            this.blocks.map(({ tag, text, start }) => h(tag, { attrs: { 'data-start': start } }, tag === 'pre' ? [h('code', text)] : text))
        );
    },
});

const coursePage = {
    data() {
        return { course: null, chapters: [], loading: true, loadError: '', loginRequired: false };
    },
    methods: {
        async load() {
            this.loading = true;
            this.loadError = '';
            try {
                const [course, items] = await Promise.all([courseRequest(''), courseRequest(this.endpoint)]);
                this.course = course;
                this.chapters = items;
                document.title = course.title + ' · ' + this.pageName;
                this.onLoaded();
            } catch (error) {
                this.loginRequired = error.status === 401;
                this.loadError = error.status || error.name === 'Error' ? error.message : '无法加载课堂，请检查网络';
            } finally {
                this.loading = false;
            }
        },
    },
    mounted() {
        this.load();
    },
};
