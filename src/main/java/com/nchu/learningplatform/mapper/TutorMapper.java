package com.nchu.learningplatform.mapper;

public interface TutorMapper {
    void save(String id, long userId, long chapterId, String status, String model, String retrieval,
              String refs, long latency);
    boolean owns(String id, long userId);
    void rate(String id, long userId, boolean helpful);
}
