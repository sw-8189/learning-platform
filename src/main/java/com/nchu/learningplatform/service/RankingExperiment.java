package com.nchu.learningplatform.service;

import com.nchu.learningplatform.dto.CourseScore;
import com.nchu.learningplatform.dto.LearningProfile;
import com.nchu.learningplatform.entity.Course;
import com.nchu.learningplatform.mapper.ExperimentMapper;
import com.nchu.learningplatform.mapper.ProfileMapper.Signal;
import java.util.*;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

@Service
@RequiredArgsConstructor
public class RankingExperiment {
    private final ExperimentMapper mapper;
    private static final String[] SCENARIOS = {"稳定兴趣", "近期转向", "冷启动", "噪声提问"};
    private static final String[] GROUPS = {"A", "B", "C", "D"};
    public record Config(int users, List<Integer> seeds, int halfLife, double lambda, String split) {}
    private record Event(int day, String type, Course course, int amount) {}
    private record Learner(int id, String group, String interest, List<Event> events) {}
    public record Failure(int seed, int sample, String scenario, String algorithm, long target, List<Long> top) {}
    public record Metric(int seed, String scope, String algorithm, int samples, int hits, double ndcg,
                         double hitRate, double coverage, int uniqueCourses, int eligibleCourses) {}
    public record Report(Config config, String version, int cutoff, List<Course> catalog,
                         Map<Integer,Integer> events, List<Metric> metrics, List<Failure> failures) {}

    private static class Totals {
        int samples;
        int hits;
        double gain;
        final Set<Long> exposed = new HashSet<>();
        final Set<Long> eligible = new HashSet<>();

        void add(List<Course> pool, List<Long> result, int rank) {
            samples++;
            pool.forEach(c -> eligible.add(c.getId()));
            exposed.addAll(result);
            if (rank >= 0) {
                hits++;
                gain += Math.log(2) / Math.log(rank + 2);
            }
        }
    }

    public Report run(Config cfg) {
        if (cfg.users < 4 || cfg.users > 2000 || cfg.seeds == null || cfg.seeds.isEmpty() ||
            cfg.seeds.size() > 8 || new HashSet<>(cfg.seeds).size() != cfg.seeds.size() ||
            cfg.seeds.stream().anyMatch(Objects::isNull) || !Set.of(7,14,30).contains(cfg.halfLife) ||
            !Double.isFinite(cfg.lambda) || cfg.lambda < 0 || cfg.lambda > 1 ||
            !("validation".equals(cfg.split) || "final".equals(cfg.split))) {
            throw new IllegalArgumentException("请核对人数、随机种子、半衰期、权重和时间段");
        }
        var catalog = mapper.catalog();
        var categories = catalog.stream().map(Course::getCategory).filter(Objects::nonNull).distinct().sorted().toList();
        if (catalog.size() < 10 || categories.size() < 2) throw new IllegalStateException("可用课程或类别过少");
        int cutoff = cfg.split.equals("validation") ? 30 : 40;
        List<Metric> metrics = new ArrayList<>();
        List<Failure> failures = new ArrayList<>();
        Map<Integer,Integer> events = new LinkedHashMap<>();
        for (int seed : cfg.seeds) {
            var rng = new Random(seed);
            var people = new ArrayList<Learner>();
            var joins = new HashMap<Long, Long>();
            int count = 0;
            for (int i = 0; i < cfg.users; i++) {
                var person = generate(i, rng, catalog, categories);
                people.add(person);
                for (var e : person.events) {
                    if (e.day >= cutoff || e.type.equals("target")) continue;
                    count++;
                    if (e.type.equals("enroll") && e.day >= cutoff - 30) joins.merge(e.course.getId(), 1L, Long::sum);
                }
            }
            events.put(seed, count);
            Map<String, Totals[]> totals = new LinkedHashMap<>();
            for (var person : people) evaluate(person, cfg, seed, cutoff, catalog, joins, totals, failures);
            totals.forEach((scope, rows) -> {
                for (int i = 0; i < GROUPS.length; i++) {
                    Totals t = rows[i];
                    metrics.add(new Metric(seed, scope, GROUPS[i], t.samples, t.hits, t.gain / t.samples,
                        (double)t.hits / t.samples, (double)t.exposed.size() / t.eligible.size(),
                        t.exposed.size(), t.eligible.size()));
                }
            });
        }
        return new Report(cfg, "synthetic-v1/hybrid-v1", cutoff, catalog, events, metrics, failures);
    }

    // Ground truth is drawn from latent category preferences, never from predicted scores.
    private Learner generate(int id, Random rng, List<Course> catalog, List<String> categories) {
        int group = id % 4;
        int initial = rng.nextInt(categories.size());
        String original = categories.get(initial);
        String different = categories.get((initial + 1 + rng.nextInt(categories.size() - 1)) % categories.size());
        String current = group == 1 ? different : original;
        var history = new ArrayList<Event>();
        Set<Long> excluded = new HashSet<>();
        if (group != 2) {
            for (int day = 0; day < 40; day++) {
                if (day % 5 == 4) continue;
                String intent = day >= 20 ? current : original;
                String type = switch (day % 10) {
                    case 0 -> "enroll";
                    case 2, 7 -> "topic";
                    case 5 -> "start";
                    case 6, 8 -> "study";
                    default -> "view";
                };
                if (type.equals("topic") && group == 3) intent = different;
                Course course = draw(rng, catalog, type.equals("enroll") ? excluded : Set.of(), intent);
                history.add(new Event(day, type, course, type.equals("study") ? 60 + rng.nextInt(1140) : 1));
                if (type.equals("enroll")) excluded.add(course.getId());
            }
        }
        // Day 30 is held out for validation and becomes observable history only at the final cutoff.
        if (group == 2) history.add(new Event(30, "target", draw(rng, catalog, excluded, current), 1));
        history.add(new Event(40, "target", draw(rng, catalog, excluded, current), 1));
        return new Learner(id + 1, SCENARIOS[group], group == 2 ? null : original, history);
    }

    private Course draw(Random rng, List<Course> catalog, Set<Long> excluded, String intent) {
        var pool = catalog.stream().filter(c -> !excluded.contains(c.getId())).toList();
        var preferred = pool.stream().filter(c -> intent.equals(c.getCategory())).toList();
        var candidates = !preferred.isEmpty() && rng.nextDouble() < 0.8 ? preferred : pool;
        return candidates.get(rng.nextInt(candidates.size()));
    }

    private void evaluate(Learner person, Config cfg, int seed, int cutoff, List<Course> catalog,
                          Map<Long,Long> joins, Map<String, Totals[]> totals, List<Failure> failures) {
        var past = person.events.stream().filter(e -> e.day < cutoff && !e.type.equals("target")).toList();
        var enrolled = past.stream().filter(e -> e.type.equals("enroll")).map(e -> e.course.getId()).collect(Collectors.toSet());
        var pool = catalog.stream().filter(c -> !enrolled.contains(c.getId())).toList();
        List<Signal> activity = new ArrayList<>(), topics = new ArrayList<>();
        for (var e : past) {
            long age = (cutoff - e.day) * 86400L;
            Course c = e.course;
            if (e.type.equals("topic")) {
                var labels = LearningTopics.extract(c.getTitle());
                if (labels.size() <= 3) for (String label : labels) topics.add(new Signal(label, "topic", 1, age));
            } else {
                activity.add(new Signal(c.getCategory() + " " + c.getTitle() + " " + c.getTags(), e.type, e.amount, age));
            }
        }
        var profile = new LearningProfile(true, 1, null, person.interest, null,
            ProfileService.aggregate(activity, cfg.halfLife), ProfileService.aggregate(topics, cfg.halfLife));
        var scores = CourseRanking.rank(pool, joins, profile, cfg.lambda);
        long target = person.events.stream().filter(e -> e.day == cutoff).findFirst().orElseThrow().course.getId();
        for (int i = 0; i < GROUPS.length; i++) {
            var ids = CourseRanking.top(scores, GROUPS[i]).stream().map(CourseScore::courseId).toList();
            int rank = ids.indexOf(target);
            for (String scope : List.of("整体", person.group, profile.questions().isEmpty() ? "无主题" : "可提取主题")) {
                totals.computeIfAbsent(scope, k -> new Totals[]{new Totals(),new Totals(),new Totals(),new Totals()})
                    [i].add(pool, ids, rank);
            }
            if (rank < 0) failures.add(new Failure(seed, person.id, person.group, GROUPS[i], target, ids));
        }
    }
}
