const sum = (list, value) => list.reduce((total, item) => total + value(item), 0);
const totalRows = (list) => sum(list, row => row.total);

new Vue({
    el: '#app',
    data: {
        ready: false, busy: false, error: '', tabs: ['推荐模拟', '问答对照', '真人盲评'], tab: 0,
        config: { users: 500, halfLife: 14, lambda: 0.35, split: 'validation' },
        seeds: '17,42,93', scope: '整体', report: null,
        algorithms: ['A','B','C','D'],
        labels: { A: 'A 热门', B: 'B 标签', C: 'C 行为混合', D: 'D 提问联动' },
        measures: { ndcg: 'NDCG@5', hitRate: '命中率@5', coverage: '课程覆盖率@5' },
        bank: null, qid: '', results: {}, running: false, stop: false,
        arms: { direct: '直接回答', rag: '检索增强' },
        states: { ANSWERED: '已回答', REFUSED: '拒答', FAILED: '服务失败' },
        counts: { trials: [], tutor: [] },
        voteNames: { C: '行为混合', D: '提问联动', TIE: '两者相当', NEITHER: '都不合适' },
        trialNames: {
            PAIRED: '不同列表', SAME: '相同列表', STARTED: '未进入比较', NO_CONSENT: '未授权',
            NO_TOPIC: '无主题', NO_CANDIDATE: '无候选课', WITHDRAWN: '配对作废',
        },
        tutorNames: { ANSWERED: '模型回答', LOCAL_ONLY: '本地检索', UNCOVERED: '资料未覆盖', UNAVAILABLE: '模型不可用' },
    },
    computed: {
        scopes() { return [...new Set(this.report.metrics.map(row => row.scope))]; },
        metrics() { return this.report.metrics.filter(row => row.scope === this.scope); },
        sampleCount() { return sum(this.metrics.filter(row => row.algorithm === 'A'), row => row.samples); },
        topicCount() {
            return sum(this.report.metrics.filter(row => row.scope === '可提取主题' && row.algorithm === 'A'), row => row.samples);
        },
        question() { return this.bank.questions.find(q => q.id === this.qid); },
        current() { return this.results[this.qid]; },
        storageKey() {
            const { version, fingerprint, model, encoder, parameters } = this.bank;
            return ['qa-review', version, fingerprint, model, encoder, parameters].join(':');
        },
        qaStats() {
            return Object.entries(this.arms).map(([key, name]) => {
                const stats = { key, name, positive: 0, negative: 0, correct: 0, refused: 0, calls: 0,
                    failed: 0, missing: 0, refs: 0, support: 0, pending: 0, time: null };
                let duration = 0, n = 0;
                for (const q of this.bank.questions) {
                    const a = this.results[q.id]?.[key];
                    if (!a) continue;
                    n++;
                    duration += a.millis;
                    stats.calls += a.calls;
                    if (a.status === 'FAILED') stats.failed++;
                    if (a.status === 'ANSWERED' && (!a.grade || a.checks.some(c => !c.grade))) stats.pending++;
                    if (q.chapter) {
                        if (a.status !== 'ANSWERED' || a.grade) stats.positive++;
                        if (a.status === 'ANSWERED' && a.grade === 'pass') stats.correct++;
                        if (key === 'rag' && a.status === 'ANSWERED' && !a.checks.some(c => c.valid)) stats.missing++;
                    } else {
                        if (a.status !== 'ANSWERED' || a.grade) stats.negative++;
                        if (a.status === 'REFUSED' || (a.status === 'ANSWERED' && a.grade === 'pass')) stats.refused++;
                    }
                    stats.refs += a.checks.filter(c => c.grade).length;
                    stats.support += a.checks.filter(c => c.grade === 'pass').length;
                }
                stats.time = n ? Math.round(duration / n) + ' 毫秒' : '暂无';
                return stats;
            });
        },
        total() { return totalRows(this.counts.trials); },
        validRows() { return this.counts.trials.filter(row => row.state === 'PAIRED' && row.vote); },
        valid() { return totalRows(this.validRows); },
        unfinished() {
            return totalRows(this.counts.trials.filter(row => ['PAIRED','SAME','STARTED'].includes(row.state) && !row.vote));
        },
        votes() {
            return Object.fromEntries(Object.keys(this.voteNames).map(k => [k, totalRows(this.validRows.filter(r => r.vote === k))]));
        },
        breakdown() {
            return Object.entries(this.trialNames).map(([state,label]) => {
                const rows = this.counts.trials.filter(r => r.state === state);
                const rated = totalRows(rows.filter(r => r.rating));
                return { label, count: totalRows(rows), answered: totalRows(rows.filter(r => r.vote)), rated,
                    average: rated ? (sum(rows, r => (r.rating || 0) * r.total) / rated).toFixed(2) : '暂无' };
            });
        },
    },
    async mounted() {
        try {
            this.bank = await researchApi('research/questions');
            this.qid = this.bank.questions[0].id;
            this.counts = await researchApi('research/summary');
            this.ready = true;
            this.results = JSON.parse(sessionStorage.getItem(this.storageKey) || '{}');
        } catch (error) { this.error = error.message; }
    },
    methods: {
        pct(n) { return (100 * n).toFixed(1) + '%'; },
        ratio(n, d) { return d ? n + ' / ' + d + ' (' + this.pct(n / d) + ')' : '暂无'; },
        stat(a, key, scope = this.scope) {
            const rows = this.report.metrics.filter(m => m.scope === scope && m.algorithm === a);
            const mean = sum(rows, m => m[key]) / rows.length;
            return { mean, sd: Math.sqrt(sum(rows, m => (m[key] - mean) ** 2) / rows.length) };
        },
        exportSimulation() {
            const summary = this.scopes.flatMap(scope => this.algorithms.map(algorithm => {
                const row = { scope, algorithm };
                for (const key of Object.keys(this.measures)) row[key] = this.stat(algorithm, key, scope);
                return row;
            }));
            const samples = this.report.config.users * this.report.config.seeds.length;
            this.download('推荐模拟', { ...this.report, summary, topicSamples: this.topicCount, samples });
        },
        exportTrials() {
            const { votes, total, valid, unfinished, breakdown } = this;
            this.download('盲评汇总', { ...this.counts, votes, total, valid, unfinished, breakdown });
        },
        async simulate() {
            const values = this.seeds.split(/[,，]/).map(s => s.trim());
            if (!values.every(v => /^-?\d{1,9}$/.test(v))) {
                this.error = '请输入以逗号分隔的整数种子';
                return;
            }
            this.error = '';
            this.busy = true;
            try {
                this.report = await researchApi('research/simulation', 'POST', { ...this.config, seeds: values.map(Number) });
                this.scope = '整体';
            } catch (error) { this.error = error.message; }
            finally { this.busy = false; }
        },
        async summary() {
            this.busy = true;
            this.error = '';
            try { this.counts = await researchApi('research/summary'); }
            catch (error) { this.error = error.message; }
            finally { this.busy = false; }
        },
        persist() {
            sessionStorage.setItem(this.storageKey, JSON.stringify(this.results));
        },
        clearQA() {
            if (!confirm('确认清除本标签页的运行结果与评分？')) return;
            this.results = {};
            sessionStorage.removeItem(this.storageKey);
        },
        async runQA(all) {
            const queue = all ? this.bank.questions.filter(q => !this.results[q.id]) : [this.question];
            if (!queue.length || !this.bank.enabled || this.busy) return;
            if (!confirm('将向已配置的云端模型发送评测问题和讲义片段，最多调用 ' + queue.length * 2 + ' 次，确认继续？')) return;
            this.busy = this.running = true;
            this.stop = false;
            this.error = '';
            try {
                for (const q of queue) {
                    if (this.stop) break;
                    this.qid = q.id;
                    const row = await researchApi('research/questions/' + q.id, 'POST');
                    if (row.fingerprint !== this.bank.fingerprint || row.model !== this.bank.model) {
                        throw new Error('题集或模型已变更，请刷新工作台');
                    }
                    for (const key of Object.keys(this.arms)) {
                        const arm = row[key];
                        arm.grade = '';
                        arm.checks = [];
                        if (key !== 'rag') continue;
                        for (const match of (arm.answer || '').matchAll(/\[(\d+)\]/g)) {
                            const number = Number(match[1]);
                            const valid = number > 0 && number <= arm.sources.length;
                            arm.checks.push({ number, valid, grade: valid ? '' : 'fail' });
                        }
                    }
                    this.$set(this.results, q.id, row);
                    this.persist();
                }
            } catch (error) { this.error = error.message; }
            finally { this.busy = this.running = false; }
        },
        exportQA() {
            const rows = Object.values(this.results).map(row => {
                const output = { id: row.id };
                for (const key of Object.keys(this.arms)) {
                    const { answer, sources, ...detail } = row[key];
                    output[key] = { ...detail, sources: sources.map(s => [s.title, s.ordinal, s.sourceAnchor]) };
                }
                return output;
            });
            const { questions, ...manifest } = this.bank;
            this.download('问答评分', { manifest, metrics: this.qaStats, rows });
        },
        download(name, data) {
            const link = document.createElement('a');
            link.href = URL.createObjectURL(new Blob([JSON.stringify(data,null,2)], { type: 'application/json' }));
            link.download = name + '-' + Date.now() + '.json';
            link.click();
            setTimeout(() => URL.revokeObjectURL(link.href), 1000);
        },
    },
});
