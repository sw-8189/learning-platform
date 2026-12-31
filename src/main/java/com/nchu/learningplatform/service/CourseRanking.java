package com.nchu.learningplatform.service;

import com.nchu.learningplatform.dto.LearningProfile;
import com.nchu.learningplatform.entity.Course;
import java.util.*;

/** All four scores use exactly the same candidate and signal snapshot. */
public final class CourseRanking {
    public record Scores(long courseId, double popular, double tags, double behavior, double linked, String reason) {}
    private record Candidate(long id, int tags, Set<String> labels) {}

    public static List<Scores> rank(List<Course> courses, Map<Long, Long> joins, LearningProfile profile, double lambda) {
        var preferences = new HashSet<String>();
        CourseTags.addExpandedTags(preferences, profile.preference());
        CourseTags.addExpandedTags(preferences, profile.interest());
        CourseTags.addExpandedTags(preferences, profile.goal());
        var candidates = courses.stream().map(c -> new Candidate(c.getId(),
            CourseTags.getMatchCount(c.getTags(), preferences),
            LearningTopics.extract(c.getTitle() + " " + c.getCategory() + " " + c.getTags() + " " + c.getDescription())
        )).toList();
        int maxTags = candidates.stream().mapToInt(Candidate::tags).max().orElse(0);
        long maxJoins = Math.max(1, joins.values().stream().mapToLong(Long::longValue).max().orElse(0));
        Map<String, Double> questions = profile.enabled() ? profile.questions() : Map.of();
        boolean behavior = candidates.stream().anyMatch(c -> similarity(c.labels(), profile.recent()) > 0);
        boolean linked = lambda > 0 && candidates.stream().anyMatch(c -> similarity(c.labels(), questions) > 0);
        List<Scores> result = new ArrayList<>();
        for (var c : candidates) {
            double popular = (double) joins.getOrDefault(c.id(), 0L) / maxJoins;
            double tags = maxTags == 0 ? 0 : (double) c.tags() / maxTags;
            double recent = similarity(c.labels(), profile.recent());
            double topic = similarity(c.labels(), questions);
            int signals = (maxTags > 0 ? 1 : 0) + (behavior ? 1 : 0);
            double mixed = signals == 0 ? popular : (tags + recent) / signals;
            double score = linked ? (mixed + lambda * topic) / (1 + lambda) : mixed;
            String reason;
            if (recent > tags) {
                reason = "延续近期学习方向：" + best(c.labels(), profile.recent());
            } else if (tags > 0) {
                reason = "符合你的学习偏好与兴趣";
            } else if (signals == 0 && popular > 0) {
                reason = "近期有学员加入这门课";
            } else {
                reason = "探索其他学习方向";
            }
            if (linked && lambda * topic > mixedContribution(tags, recent, popular, signals)) {
                reason = "与你的提问主题相关：" + best(c.labels(), questions);
            }
            result.add(new Scores(c.id(), popular, tags, mixed, score, reason));
        }
        result.sort(Comparator.comparingDouble(Scores::linked).reversed().thenComparingLong(Scores::courseId));
        return result;
    }

    public static List<Scores> top(List<Scores> rows, String group) {
        java.util.function.ToDoubleFunction<Scores> key = switch (group) {
            case "A" -> Scores::popular;
            case "B" -> Scores::tags;
            case "C" -> Scores::behavior;
            case "D" -> Scores::linked;
            default -> throw new IllegalArgumentException("未知排序组");
        };
        return rows.stream().sorted(Comparator.comparingDouble(key).reversed()
            .thenComparingLong(Scores::courseId)).limit(5).toList();
    }

    private static double mixedContribution(double tags, double recent, double popular, int count) {
        return count == 0 ? popular : Math.max(tags, recent) / count;
    }

    private static double similarity(Set<String> labels, Map<String, Double> weights) {
        if (labels.isEmpty() || weights.isEmpty()) return 0;
        double overlap = labels.stream().mapToDouble(k -> weights.getOrDefault(k, 0.0)).sum();
        double norm = weights.values().stream().mapToDouble(w -> w * w).sum();
        return norm == 0 ? 0 : overlap / Math.sqrt(labels.size() * norm);
    }

    private static String best(Set<String> labels, Map<String, Double> weights) {
        return labels.stream().max(Comparator.comparingDouble(k -> weights.getOrDefault(k, 0.0))).orElse("");
    }

    private CourseRanking() {}
}
