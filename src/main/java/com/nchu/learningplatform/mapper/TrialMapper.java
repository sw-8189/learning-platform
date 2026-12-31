package com.nchu.learningplatform.mapper;

import java.util.List;

public interface TrialMapper {
    record Trial(String code, String state, long revision, boolean linkedLeft, String snapshot,
                 String choice, Integer rating, String suggestion) {}
    record Tally(String state, String vote, Integer rating, String suggestion, long total) {}
    record TutorCount(String status, Boolean helpful, Boolean supported, long total) {}

    Trial current(long user);
    void begin(long user, String code, boolean linkedLeft, long revision);
    void pair(long user, String state, long revision, String snapshot, String config);
    int choose(long user, String code, String choice);
    int feedback(long user, String code, int rating, String suggestion);
    void invalidate(long user);
    void removeCourse(long course);
    List<ProfileMapper.Signal> topics(long user);
    boolean hasCitation(long user, String request);
    void citation(long user, String request, boolean supported);
    List<Tally> tally();
    List<TutorCount> answers();
}
