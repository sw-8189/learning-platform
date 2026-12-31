package com.nchu.learningplatform.service;

import com.nchu.learningplatform.dto.LearningProfile;
import com.nchu.learningplatform.mapper.CourseMapper;
import com.nchu.learningplatform.mapper.ProfileMapper;
import com.nchu.learningplatform.mapper.UserMapper;
import com.nchu.learningplatform.mapper.TrialMapper;
import com.nchu.learningplatform.mapper.RecommendationMapper;
import java.util.*;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class ProfileService {
    private final ProfileMapper data;
    private final TrialMapper trials;
    private final RecommendationMapper recommendations;
    private final UserMapper users;
    private final CourseMapper courses;
    @Value("${app.profile.half-life-days:14}") private int halfLife;

    public int halfLifeDays() {
        return Math.max(1, halfLife);
    }

    public ProfileMapper.Consent consent(long user, boolean lock) {
        if (lock) data.ensure(user);
        var state = data.consent(user, lock);
        return state == null ? new ProfileMapper.Consent(false, 0) : state;
    }

    // Recheck the original opt-in after retrieval and any delayed cloud response.
    @Transactional
    public void analyze(long user, String request, String question, ProfileMapper.Consent before) {
        if (!before.enabled() || !before.equals(consent(user, true))) return;
        var topics = LearningTopics.extract(question);
        if (topics.size() > 3) return;
        for (var topic : topics) data.topic(user, request, topic, before.revision());
    }

    @Transactional
    public LearningProfile change(long user, Boolean enabled) {
        var original = consent(user, true);
        if (enabled != null && original.enabled() == enabled) return get(user);
        if (!Boolean.TRUE.equals(enabled)) trials.invalidate(user);
        data.change(user, enabled);
        recommendations.invalidate(user);
        if (enabled == null) data.clear(user);
        return get(user);
    }

    @Transactional(readOnly = true)
    public LearningProfile get(long user) {
        var state = consent(user, false);
        var account = users.findById(user);
        if (account == null) throw new SecurityException("账号不存在");
        return new LearningProfile(state.enabled(), state.revision(), account.getLearningPreference(),
            account.getCourseInterest(), account.getLearningGoal(), aggregate(data.activity(user)),
            state.enabled() ? aggregate(data.topics(user)) : Map.of());
    }

    private Map<String, Double> aggregate(List<ProfileMapper.Signal> rows) {
        return aggregate(rows, halfLifeDays());
    }

    static Map<String, Double> aggregate(List<ProfileMapper.Signal> rows, int days) {
        var weights = new TreeMap<String, Double>();
        for (var row : rows) {
            // Daily caps prevent refreshing or frequent auto-save from dominating the profile.
            double base = switch (row.kind()) {
                case "study" -> Math.min(4, row.amount() / 600);
                case "enroll", "complete" -> 2;
                case "withdraw", "undo" -> -2;
                case "start" -> 1;
                case "click" -> 0.5;
                case "topic" -> row.amount();
                default -> 0.2;
            };
            var labels = row.kind().equals("topic") ? Set.of(row.label()) : LearningTopics.extract(row.label());
            double decay = Math.pow(0.5, Math.max(0, row.age()) / (86400.0 * days));
            for (String label : labels) weights.merge(label, base * decay / labels.size(), Double::sum);
        }
        weights.values().removeIf(w -> w < 0.001);
        return weights;
    }

    public void view(long user, long course) {
        if (courses.findById(course) == null) throw new NoSuchElementException("课程不存在");
        event(user, course, "view");
    }

    public void event(long user, long course, String type) {
        data.record(user, course, null, type, 1, UUID.randomUUID().toString(), null);
    }
}
