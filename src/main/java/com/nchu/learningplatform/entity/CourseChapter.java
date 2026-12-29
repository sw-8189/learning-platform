package com.nchu.learningplatform.entity;

import lombok.Data;

@Data
public class CourseChapter {

    private Long id;
    private Long courseId;
    private String title;
    private String content;
    private String videoUrl;
    private String materialUrl;
    private int sortOrder;
    private boolean published;
}
