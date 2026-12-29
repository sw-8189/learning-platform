// 两个独立页面共用课程上下文。服务端仍会按令牌核对管理权限和选课关系。
const courseParams = new URLSearchParams(location.search);
const courseId = Number(courseParams.get('course'));
const courseRoot = '/api/courses/' + courseId;
const courseToken = localStorage.getItem('token');

async function courseRequest(path, method = 'GET', data, keepalive = false) {
    if (!courseToken) throw Object.assign(new Error('请先登录'), { status: 401 });
    if (!Number.isSafeInteger(courseId) || courseId < 1) throw new Error('课程编号无效');
    const response = await fetch(courseRoot + path, {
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
    if (!result) throw new Error('未找到课程');
    return result;
}

// 讲义支持围栏代码块。正文和代码都作为文本渲染，不执行讲义中的 HTML。
Vue.component('lesson-notes', {
    props: { content: { type: String, required: true } },
    computed: {
        blocks() {
            return this.content
                .split(/^```[\w-]*\r?\n([\s\S]*?)\r?\n```[ \t]*\r?$/gm)
                .map((text, index) => ({ code: index % 2 === 1, text: text.replace(/^\s*\n|\s+$/g, '') }))
                .filter((block) => block.text);
        },
    },
    render(h) {
        return h(
            'div',
            { class: 'prose' },
            this.blocks.map((block) => (block.code ? h('pre', [h('code', block.text)]) : h('p', block.text)))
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
