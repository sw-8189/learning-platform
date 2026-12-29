// Older profiles may still store English preference labels.
const platformLabels = new Map(
    Object.entries({
        Male: '男',
        Female: '女',
        'Visual Learning': '视觉学习',
        'Auditory Learning': '听觉学习',
        'Hands-on Practice': '动手实践',
        'Reading & Writing': '阅读写作',
        'Social Learning': '社交学习',
        'Independent Learning': '独立学习',
        'Programming Development': '编程开发',
        'Frontend Development': '前端开发',
        'Backend Development': '后端开发',
        'Data Science': '数据科学',
        'Artificial Intelligence': '人工智能',
        'Design & Creativity': '设计创意',
        'Business Management': '商业管理',
        'Professional Skills': '职业技能',
        'Career Advancement': '职业提升',
        'Skill Expansion': '技能拓展',
        'Academic Advancement': '学术深造',
        'Hobby & Interest': '兴趣爱好',
        Beginner: '初级',
        Intermediate: '中级',
        Advanced: '高级',
        'Prefer not to say': '保密',
        Elementary: '初级',
        前端学习: '前端开发',
        Uncategorized: '未分类',
        Unknown: '未知',
    })
);

function platformText(value, fallback = '') {
    if (value == null || value === '') return fallback;
    return platformLabels.get(String(value).trim()) || String(value);
}

// Keep server and browser diagnostics out of user-facing messages.
function platformError(message, fallback) {
    if (typeof message !== 'string' || !/[\u4e00-\u9fff]/.test(message)) return fallback;
    if (/\n|Exception|[A-Za-z]{2,}\s+[A-Za-z]{2,}|[a-z]+\.[a-z]+\./i.test(message)) return fallback;
    return message;
}
