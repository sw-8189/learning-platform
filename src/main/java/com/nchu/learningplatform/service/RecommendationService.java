package com.nchu.learningplatform.service;

import com.nchu.learningplatform.dto.RecommendedPage;
import com.nchu.learningplatform.entity.Course;
import com.nchu.learningplatform.mapper.ProfileMapper;
import com.nchu.learningplatform.mapper.RecommendationMapper;
import java.util.*;
import java.util.stream.Collectors;
import java.util.function.ToDoubleFunction;
import com.nchu.learningplatform.service.CourseRanking.Scores;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class RecommendationService {
    private final RecommendationMapper batches;
    private final ProfileService profiles;
    private final ProfileMapper activity;
    @Value("${app.ranking.topic-weight:0.35}") private double weight;
    @Value("${app.ranking.enabled:true}") private boolean enabled;

    @Transactional
    public RecommendedPage page(long user, String batch, int page, int size) {
        if (!enabled) throw new NoSuchElementException("个性化排序未启用");
        if (page < 1 || page > 100000 || size < 1 || size > 50) throw new IllegalArgumentException("分页参数无效");
        var consent = profiles.consent(user, true);
        if (batch != null && !batches.valid(batch, user, consent.revision())) {
            throw new NoSuchElementException("推荐已更新");
        }
        var courses = batches.candidates(user);
        if (batch == null) {
            batches.expire(user);
            batch = UUID.randomUUID().toString();
            double lambda = Double.isFinite(weight) ? Math.max(0, Math.min(1, weight)) : 0;
            batches.batch(batch, user, "days=" + profiles.halfLifeDays() + ";lambda=" + lambda, consent.revision());
            var popularity = new HashMap<Long, Long>();
            for (var row : batches.popularity(batch)) popularity.put(row.courseId(), row.learners());
            var scores = CourseRanking.rank(courses, popularity, profiles.get(user), lambda);
            if (!scores.isEmpty()) batches.items(batch, scores);
        }
        var byId = courses.stream().collect(Collectors.toMap(Course::getId, c -> c));
        var eligible = batches.positions(batch).stream().filter(p -> byId.containsKey(p.courseId())).toList();
        int current = Math.min(page, Math.max(1, (eligible.size() + size - 1) / size));
        var items = eligible.stream().skip((long) (current - 1) * size).limit(size)
            .map(p -> new RecommendedPage.Item(byId.get(p.courseId()), p.position(), p.reason())).toList();
        return new RecommendedPage(batch, current, size, eligible.size(), items);
    }

    @Transactional
    public Map<String, List<Scores>> compare(long user, String batch) {
        if (!enabled || !batches.valid(batch, user, profiles.consent(user, true).revision())) {
            throw new NoSuchElementException("推荐已更新");
        }
        var candidates = batches.candidates(user).stream().map(Course::getId).collect(Collectors.toSet());
        var snapshot = batches.scores(batch).stream().filter(s -> candidates.contains(s.courseId())).toList();
        return Map.of("A", sorted(snapshot, Scores::popular), "B", sorted(snapshot, Scores::tags),
            "C", sorted(snapshot, Scores::behavior), "D", sorted(snapshot, Scores::linked));
    }

    private List<Scores> sorted(List<Scores> scores, ToDoubleFunction<Scores> score) {
        return scores.stream().sorted(Comparator.comparingDouble(score).reversed()
            .thenComparingLong(Scores::courseId)).limit(5).toList();
    }

    @Transactional
    public void record(long user, String batch, long course, String type) {
        if (type == null || !Set.of("impression", "click", "dismiss").contains(type)) {
            throw new IllegalArgumentException("无效的推荐操作");
        }
        if (!enabled || !batches.valid(batch, user, profiles.consent(user, true).revision())
            || !batches.includes(batch, course)) throw new NoSuchElementException("推荐已更新");
        // Server-derived event identity makes retries and re-rendering the same card idempotent.
        activity.record(user, course, null, type, 1, batch + ":" + course + ":" + type, batch);
    }
}
