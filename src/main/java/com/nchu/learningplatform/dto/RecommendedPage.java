package com.nchu.learningplatform.dto;

import com.nchu.learningplatform.entity.Course;
import java.util.List;

public record RecommendedPage(String batchId, int page, int size, int total, List<Item> records) {
    public record Item(Course course, int rank, String reason) {}
}
