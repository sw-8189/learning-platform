package com.nchu.learningplatform.service;

import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.Map;
import java.util.Set;
import java.util.regex.Pattern;

public final class LearningTopics {
    private static final Map<String, Pattern> VOCABULARY = new LinkedHashMap<>();
    static {
        define("数据库", "mysql|sql|jdbc|数据库|数据源|索引优化|事务隔离|联合索引|订单表");
        define("Java", "java|jdk|jvm|hashmap|linkedhashmap|arraylist|map|面向对象|集合框架");
        define("后端开发", "spring|springboot|mybatis|mapper|后端|微服务|依赖注入|接口鉴权|消息队列");
        define("前端开发", "vue|html|css|javascript|typescript|react|dom|前端|表单|响应式|路由|组件");
        define("Python", "python|pandas|numpy");
        define("人工智能", "ai|机器学习|人工智能|深度学习|神经网络|大模型|推荐算法|自然语言处理");
        define("数据科学", "数据分析|数据科学|数据可视化|统计学|大数据");
        define("计算机基础", "数据结构|计算机网络|操作系统|linux|算法设计");
        define("设计创意", "平面设计|设计创意|摄影|photoshop|插画|剪辑");
        define("商业管理", "商业管理|市场营销|财务|创业|运营管理");
        define("职业技能", "职业技能|办公软件|英语|excel|沟通技巧|面试");
    }

    private static void define(String name, String pattern) {
        VOCABULARY.put(name, Pattern.compile("(?<![a-z])(?:" + pattern + ")(?![a-z])", Pattern.CASE_INSENSITIVE));
    }

    public static Set<String> extract(String text) {
        var result = new LinkedHashSet<String>();
        VOCABULARY.forEach((topic, pattern) -> {
            if (pattern.matcher(text).find()) result.add(topic);
        });
        return result;
    }

    private LearningTopics() {}
}
