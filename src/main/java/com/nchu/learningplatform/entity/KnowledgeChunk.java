package com.nchu.learningplatform.entity;

import lombok.Data;

@Data
public class KnowledgeChunk {
    private long id;
    private long chapterId;
    private long contentVersion;
    private String sourceHash;
    private int ordinal;
    private int sourceAnchor;
    private String body;
    private byte[] embedding;
    private String encoderVersion;
    private String title;
}
