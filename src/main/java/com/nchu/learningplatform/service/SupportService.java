package com.nchu.learningplatform.service;

import com.nchu.learningplatform.mapper.UserMapper;
import java.util.List;
import java.util.Map;
import java.util.regex.Pattern;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

@Service
@RequiredArgsConstructor
public class SupportService {

    private final StudyCheckInService checkIns;
    private final UserMapper users;

    public record Answer(String answer, String action) {}

    private record Topic(Pattern keywords, String answer, String action) {
        Topic(String keywords, String answer, String action) {
            this(Pattern.compile(keywords, Pattern.CASE_INSENSITIVE), answer, action);
        }
    }

    private static final List<Topic> TOPICS = List.of(
        new Topic(
            "人工|客服|退款|管理员|\\b(human|staff|support|agent|admin|refund)\\b",
            "可以给人工客服发私信，回复会显示在消息中心。",
            "contact"
        ),
        new Topic(
            "付款|支付|订单|买课|价格|购买|\\b(pay|paying|paid|payments?|checkout|alipay|orders?|purchase|money|price|buy)\\b",
            "付费课程使用支付宝沙箱。在课程中心选择课程，打开支付宝后使用沙箱买家账号付款。回到订单窗口，点击“核实支付结果”。已付款的课程可以重新打开订单查询，请勿重复付款。",
            "courses"
        ),
        new Topic(
            "打卡|签到|断签|连续|日历|学习天数|\\b(streaks?|check[ -]?ins?|calendar|missed|study days|studied)\\b",
            "每天学习后可以打卡一次，漏签一天会中断连续记录，每周从周一开始统计。",
            "checkin"
        ),
        new Topic(
            "密码|头像|资料|邮箱|偏好|\\b(passwords?|avatar|profile|email|preferences?)\\b",
            "可以在“我的信息”修改个人资料和密码。如果忘记密码，请在登录页点击“忘记密码”。",
            "profile"
        ),
        new Topic(
            "我的课程|已加入|已选|退课|退出课程|进度|\\b(joined|my courses|enrolled|unenroll|leave|quit|progress)\\b",
            "“我的课程”中可查看已选课程与学习统计。退出课程不会自动退款。",
            "mine"
        ),
        new Topic(
            "社区|帖子|评论|回答|提问|\\b(community|posts?|comments?|answers?|discussions?)\\b",
            "在学习社区发布问答帖，可以把有帮助的回复设为最佳答案。",
            "community"
        ),
        new Topic(
            "课程|选课|加入|推荐|免费|报名|\\b(courses?|join|enroll|enrol|learn|start|free|recommendations?)\\b",
            "打开课程中心，查看推荐或搜索全部课程。免费课程可以直接加入，付费课程需核实支付结果。",
            "courses"
        )
    );

    public Answer ask(long userId, String question) {
        for (Topic topic : TOPICS) {
            if (!topic.keywords().matcher(question).find()) continue;
            if ("checkin".equals(topic.action())) {
                var stats = checkIns.getSummary(userId);
                return new Answer(
                    "已连续打卡 " +
                        stats.get("streakDays") +
                        " 天，本周学习 " +
                        stats.get("thisWeekDays") +
                        " 天。 " +
                        stats.get("reminder") +
                        " " +
                        topic.answer(),
                    "checkin"
                );
            }
            return new Answer(topic.answer(), topic.action());
        }
        return new Answer("暂时没有找到相关答案，你可以把问题转给人工客服。", "contact");
    }

    public Map<String, Object> findAgent(long userId) {
        return users.findSupportAgent(userId);
    }
}
