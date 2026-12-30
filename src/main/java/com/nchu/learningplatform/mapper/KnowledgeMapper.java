package com.nchu.learningplatform.mapper;

import com.nchu.learningplatform.entity.KnowledgeChunk;
import java.util.List;

public interface KnowledgeMapper {
    boolean active(long userId);
    int count(long chapterId, String encoder);
    void clear(long chapterId);
    void insert(List<KnowledgeChunk> chunks);
    List<KnowledgeChunk> readable(long courseId, long userId, String encoder, Long chunkId);
}
