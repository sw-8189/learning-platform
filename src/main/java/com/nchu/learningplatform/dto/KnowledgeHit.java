package com.nchu.learningplatform.dto;

import com.nchu.learningplatform.entity.KnowledgeChunk;

public record KnowledgeHit(long chunkId, long chapterId, String title, long contentVersion,
                           int ordinal, int sourceAnchor, String text) {
    public static KnowledgeHit from(KnowledgeChunk k) {
        return new KnowledgeHit(k.getId(), k.getChapterId(), k.getTitle(), k.getContentVersion(),
            k.getOrdinal(), k.getSourceAnchor(), k.getBody());
    }
}
