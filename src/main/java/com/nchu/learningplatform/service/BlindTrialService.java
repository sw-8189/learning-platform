package com.nchu.learningplatform.service;

import com.nchu.learningplatform.dto.CourseScore;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.nchu.learningplatform.dto.LearningProfile;
import com.nchu.learningplatform.entity.Course;
import com.nchu.learningplatform.mapper.ExperimentMapper;
import com.nchu.learningplatform.mapper.RecommendationMapper;
import com.nchu.learningplatform.mapper.TrialMapper;
import com.nchu.learningplatform.mapper.TrialMapper.Trial;
import java.util.*;
import java.util.concurrent.ThreadLocalRandom;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class BlindTrialService {
    private final ResearchAccess access;
    private final ProfileService profiles;
    private final RecommendationMapper recommendations;
    private final TrialMapper trials;
    private final ExperimentMapper experiments;
    private final ObjectMapper json;
    @Value("${app.ranking.topic-weight:0.35}") private double weight;

    public record Card(long id, String title, String level, String category, String cover, Double price,
                       String description, String reason) {
        Card hideReason() {
            return new Card(id, title, level, category, cover, price, description, null);
        }
    }
    public record Pair(List<Card> left, List<Card> right) {}
    public record View(String code, String state, Pair pair, String choice, Integer rating, String suggestion) {}

    @Transactional(readOnly = true)
    public Map<String, Object> summary() {
        return Map.of("trials", trials.tally(), "tutor", trials.answers());
    }

    @Transactional
    public void rateCitation(long user, String request, Boolean supported) {
        access.requireParticipant(user);
        if (supported == null) throw new IllegalArgumentException("请选择一项");
        // 与结束体验共用同一行锁，防止已经关闭的配对再写入评价。
        var trial = trials.current(user);
        if (trial == null || !"STARTED".equals(trial.state())) throw new IllegalStateException("当前体验已结束");
        trials.citation(user, request, supported);
        if (!trials.hasCitation(user, request)) throw new IllegalStateException("当前体验没有这条回答");
    }

    @Transactional
    public View open(long user, boolean begin, boolean pair) {
        access.requireParticipant(user);
        var consent = profiles.consent(user, true);
        var trial = trials.current(user);
        if (trial == null && begin) {
            trials.begin(user, UUID.randomUUID().toString(), ThreadLocalRandom.current().nextBoolean(), consent.revision());
            trial = trials.current(user);
        }
        if (trial == null) return new View(null, "INVITED", null, null, null, null);
        if (pair && trial.state().equals("STARTED")) {
            assign(user, trial, consent.enabled(), consent.revision());
            trial = trials.current(user);
        }
        return view(user, trial);
    }

    private void assign(long user, Trial trial, boolean enabled, long revision) {
        var base = profiles.get(user);
        // Keep the same preferences and behavior for both arms; only use questions from this trial.
        var profile = new LearningProfile(enabled, revision, base.preference(), base.interest(), base.goal(),
            base.recent(), enabled ? ProfileService.aggregate(trials.topics(user), profiles.halfLifeDays()) : Map.of());
        var pool = recommendations.candidates(user);
        var courses = pool.stream().collect(Collectors.toMap(Course::getId, c -> c));
        String state;
        String snapshot = null;
        double lambda = Double.isFinite(weight) ? Math.max(0, Math.min(1, weight)) : 0;
        if (!enabled) state = "NO_CONSENT";
        else if (profile.questions().isEmpty()) state = "NO_TOPIC";
        else if (pool.isEmpty()) state = "NO_CANDIDATE";
        else {
            var joins = new HashMap<Long,Long>();
            for (var row : experiments.recent()) joins.put(row.courseId(), row.learners());
            var baseline = CourseRanking.top(CourseRanking.rank(pool, joins, profile, 0), "C");
            var linked = CourseRanking.top(CourseRanking.rank(pool, joins, profile, lambda), "D");
            var c = cards(baseline, courses);
            var d = cards(linked, courses);
            state = c.stream().map(Card::id).toList().equals(d.stream().map(Card::id).toList()) ? "SAME" : "PAIRED";
            try {
                snapshot = json.writeValueAsString(trial.linkedLeft() ? new Pair(d,c) : new Pair(c,d));
            } catch (JsonProcessingException e) {
                throw new IllegalStateException("无法保存配对");
            }
        }
        trials.pair(user, state, revision, snapshot, "hybrid-v1;days=" + profiles.halfLifeDays() + ";lambda=" + lambda);
    }

    private List<Card> cards(List<CourseScore> scores, Map<Long, Course> courses) {
        return scores.stream().map(row -> {
            var c = courses.get(row.courseId());
            return new Card(c.getId(), c.getTitle(), c.getLevel(), c.getCategory(), c.getCoverUrl(),
                c.getPrice(), c.getDescription(), row.reason());
        }).toList();
    }

    private View view(long user, Trial trial) {
        Pair pair = null;
        String state = trial.state();
        if (trial.snapshot() != null) {
            try {
                pair = json.readValue(trial.snapshot(), Pair.class);
            } catch (JsonProcessingException e) {
                throw new IllegalStateException("配对记录无法读取");
            }
            var available = recommendations.candidates(user).stream().map(Course::getId).collect(Collectors.toSet());
            if (!java.util.stream.Stream.concat(pair.left.stream(), pair.right.stream()).allMatch(c -> available.contains(c.id))) {
                trials.invalidate(user);
                return view(user, trials.current(user));
            }
            if (trial.choice() == null) {
                state = "READY";
                pair = new Pair(pair.left.stream().map(Card::hideReason).toList(),
                    pair.right.stream().map(Card::hideReason).toList());
            }
        }
        if (trial.choice() != null) state = "ANSWERED";
        return new View(trial.code(), state, pair, trial.choice(), trial.rating(), trial.suggestion());
    }

    @Transactional
    public View submit(long user, String code, String choice, Integer rating, String suggestion) {
        access.requireParticipant(user);
        var consent = profiles.consent(user, true);
        Trial trial = trials.current(user);
        if (trial == null || !trial.code().equals(code)) throw new SecurityException("体验编号无效");
        if (!consent.enabled() || consent.revision() != trial.revision() || trial.snapshot() == null) {
            return view(user, trial);
        }
        var current = view(user, trial);
        if (current.pair == null) return current;
        if (choice != null) {
            if (!Set.of("LEFT","RIGHT","TIE","NEITHER").contains(choice)) throw new IllegalArgumentException("请选择一项");
            if (trial.choice() == null) trials.choose(user, code, choice);
        } else {
            if (trial.choice() == null || rating == null || rating < 1 || rating > 5 || suggestion == null ||
                !Set.of("方向匹配","难度不合适","内容重复","希望更多新方向","暂无建议").contains(suggestion)) {
                throw new IllegalArgumentException("请先投票，再评价推荐理由");
            }
            if (trial.rating() == null) trials.feedback(user, code, rating, suggestion);
        }
        return view(user, trials.current(user));
    }
}
