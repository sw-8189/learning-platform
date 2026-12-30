// 只用于阶段 2 开发集，不要在独立论文评测集上调整阈值。
const cases = require('./retrieval-dev.json');
const assert = require('node:assert/strict');
const port = Number(process.env.SERVER_PORT || 8080);

async function run() {
    const stats = ['keyword', 'vector', 'hybrid'].map(mode => ({
        mode, questions: 0, first: 0, top3: 0, unsupported: 0, empty: 0,
    }));
    for (const { courseId, questions } of cases) {
        const token = process.env['COURSE_TOKEN_' + courseId];
        assert.ok(token, '请设置课程 ' + courseId + ' 的已选课会话');
        async function request(path, body) {
            const response = await fetch('http://127.0.0.1:' + port + '/api/courses/' + courseId + path, {
                redirect: 'error',
                method: body ? 'POST' : 'GET',
                headers: { Authorization: token, 'Content-Type': 'application/json' },
                body: JSON.stringify(body),
            });
            assert.ok(response.ok, courseId + path + ' 请求失败：' + response.status);
            return response.json();
        }
        const lessons = await request('/classroom');
        const ids = new Map(lessons.map(item => [item.id, item]));
        for (const { question, chapter } of questions) {
            const expected = chapter && lessons.find(item => item.title === chapter);
            assert.ok(!chapter || expected, '开发集章节缺失：' + chapter);
            for (const row of stats) {
                const hits = await request('/chapters/' + lessons[0].id + '/search', { question, mode: row.mode });
                assert.ok(hits.length <= 3);
                assert.equal(new Set(hits.map(h => h.text.replace(/\s+/g, ''))).size, hits.length);
                for (const hit of hits) {
                    const lesson = ids.get(hit.chapterId);
                    assert.equal(lesson.contentVersion, hit.contentVersion);
                    assert.ok(lesson.content.startsWith(hit.text, hit.sourceAnchor));
                    assert.deepEqual(await request('/citations/' + hit.chunkId), hit);
                }
                if (expected) {
                    row.questions++;
                    if (hits[0]?.chapterId === expected.id) row.first++;
                    if (hits.some(hit => hit.chapterId === expected.id)) row.top3++;
                } else {
                    row.unsupported++;
                    if (hits.length === 0) row.empty++;
                }
            }
        }
    }
    console.table(stats);
}

run().catch(error => {
    console.error(error.message);
    process.exitCode = 1;
});
