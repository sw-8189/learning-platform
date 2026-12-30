package com.nchu.learningplatform.mapper;

import com.nchu.learningplatform.entity.Course;
import com.nchu.learningplatform.service.CourseRanking.Scores;
import java.util.List;

public interface RecommendationMapper {
    record Joins(long courseId, long learners) {}
    record Position(long courseId, int position, String reason) {}

    List<Course> candidates(long user);
    List<Joins> popularity(String id);
    void batch(String id, long user, String config, long revision);
    void items(String id, List<Scores> scores);
    List<Scores> scores(String id);
    List<Position> positions(String id);
    boolean valid(String id, long user, long revision);
    boolean includes(String id, long course);
    void invalidate(long user);
    void expire(long user);
}
