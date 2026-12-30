package com.nchu.learningplatform.dto;

import java.util.List;

public record TutorReply(String requestId, String status, String answer, List<KnowledgeHit> citations) {}
