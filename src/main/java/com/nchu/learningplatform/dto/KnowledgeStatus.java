package com.nchu.learningplatform.dto;

public record KnowledgeStatus(long chapterId, long contentVersion, int count, String state, String reason) {}
