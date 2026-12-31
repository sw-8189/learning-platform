// 概览只派生展示数据，继续学习使用课堂原有的断点恢复逻辑。
const overviewModule = {
    computed: {
        nextCourse() {
            const available = this.userCourses.filter(course => course.chapterCount > 0);
            const recent = [...available].sort((a, b) =>
                (Date.parse(b.lastStudiedAt) || 0) - (Date.parse(a.lastStudiedAt) || 0)
            );
            return recent.find(course => course.completedCount < course.chapterCount) || recent[0];
        },
        weekDays() {
            // 以打卡接口的日期为准，避免午夜时浏览器和服务端时区不同。
            if (!this.checkInSummary) return [];
            const date = new Date(this.checkInSummary.today + 'T00:00:00Z');
            date.setUTCDate(date.getUTCDate() - (date.getUTCDay() + 6) % 7);
            return this.checkInWeekDays.map(label => {
                const key = date.toISOString().slice(0, 10);
                const day = this.checkInHeatmap.find(row => row.date === key);
                const entry = {
                    label: label.slice(-1), date: key, number: date.getUTCDate(),
                    checked: Boolean(day?.checked), today: key === this.checkInSummary.today,
                };
                date.setUTCDate(date.getUTCDate() + 1);
                return entry;
            });
        },
        unreadTotal() {
            const total = this.unreadNotificationCount + this.unreadMessageCount;
            return total > 99 ? '99+' : total;
        },
    },
};
