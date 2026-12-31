async function researchApi(path, method = 'GET', data) {
    const token = localStorage.getItem('token');
    if (!token) throw new Error('请先登录');
    const response = await fetch('/api/' + path, {
        method, cache: 'no-store',
        headers: { Authorization: token, 'Content-Type': 'application/json' },
        body: data === undefined ? undefined : JSON.stringify(data),
    });
    const result = await response.json().catch(() => null);
    if (response.ok) return result;
    if (response.status === 401) throw new Error('登录已失效，请重新登录');
    if (response.status === 403) throw new Error('当前账号没有访问权限');
    if (response.status === 404) throw new Error('当前环境未开放实验');
    throw new Error(response.status === 400 && result?.message ? result.message : '暂时无法处理，请稍后重试');
}
