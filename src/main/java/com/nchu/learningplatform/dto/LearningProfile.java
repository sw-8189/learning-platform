package com.nchu.learningplatform.dto;

import java.util.Map;

public record LearningProfile(boolean enabled, long revision, String preference, String interest, String goal,
                              Map<String, Double> recent, Map<String, Double> questions) {}
