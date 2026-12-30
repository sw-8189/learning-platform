package com.nchu.learningplatform.service;

import java.util.*;

public final class CourseTags {
    private static final Map<String, String> TAG_ALIASES = buildTagAliases();
    private CourseTags() {}

    public static int getMatchCount(String courseTags, Set<String> userTags) {
        if (courseTags == null || courseTags.isEmpty()) {
            return 0;
        }
        int count = 0;
        String[] tags = courseTags.split(",");
        for (String tag : tags) {
            if (userTags.contains(tag.trim())) {
                count++;
            }
        }
        return count;
    }

    private static Map<String, String> buildTagAliases() {
        Map<String, String> aliases = new HashMap<>();
        addAlias(aliases, "Male", "男");
        addAlias(aliases, "Female", "女");
        addAlias(aliases, "Visual Learning", "视觉学习");
        addAlias(aliases, "Auditory Learning", "听觉学习");
        addAlias(aliases, "Hands-on Practice", "动手实践");
        addAlias(aliases, "Reading & Writing", "阅读写作");
        addAlias(aliases, "Social Learning", "社交学习");
        addAlias(aliases, "Independent Learning", "独立学习");
        addAlias(aliases, "Programming Development", "编程开发");
        addAlias(aliases, "Frontend Development", "前端开发");
        aliases.put("前端学习", "Frontend Development");
        addAlias(aliases, "Backend Development", "后端开发");
        addAlias(aliases, "Data Science", "数据科学");
        addAlias(aliases, "Artificial Intelligence", "人工智能");
        addAlias(aliases, "Design & Creativity", "设计创意");
        addAlias(aliases, "Business Management", "商业管理");
        addAlias(aliases, "Professional Skills", "职业技能");
        addAlias(aliases, "Career Advancement", "职业提升");
        addAlias(aliases, "Skill Expansion", "技能拓展");
        addAlias(aliases, "Academic Advancement", "学术深造");
        addAlias(aliases, "Hobby & Interest", "兴趣爱好");
        return Collections.unmodifiableMap(aliases);
    }

    private static void addAlias(Map<String, String> aliases, String english, String legacyChinese) {
        aliases.put(english, legacyChinese);
        aliases.put(legacyChinese, english);
    }

    public static String normalizeFilter(String value) {
        if (value == null) {
            return null;
        }
        String trimmed = value.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }

    public static String getTagAlias(String value) {
        String normalized = normalizeFilter(value);
        return normalized == null ? null : TAG_ALIASES.get(normalized);
    }

    public static void addExpandedTags(Set<String> tags, String rawValues) {
        if (rawValues == null || rawValues.isBlank()) {
            return;
        }
        for (String value : rawValues.split(",")) {
            String normalized = normalizeFilter(value);
            if (normalized == null) {
                continue;
            }
            tags.add(normalized);
            String alias = getTagAlias(normalized);
            if (alias != null && !alias.isBlank()) {
                tags.add(alias);
            }
        }
    }

}
