package com.nchu.learningplatform.mapper;

import java.util.List;

public interface ProfileMapper {
    record Consent(boolean enabled, long revision) {}
    record Signal(String label, String kind, double amount, long age) {}

    void ensure(long userId);
    Consent consent(long userId, boolean lock);
    void change(long userId, Boolean enabled);
    void clear(long userId);
    void topic(long userId, String request, String topic, long revision);
    List<Signal> topics(long userId);
    List<Signal> activity(long userId);
    int record(long userId, long courseId, Long chapter, String type, int amount, String key, String batch);
    Boolean completed(long userId, long chapter);
    boolean enrolled(long userId, long courseId);
}
