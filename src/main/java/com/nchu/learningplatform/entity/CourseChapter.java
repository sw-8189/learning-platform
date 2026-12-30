package com.nchu.learningplatform.entity;

import com.fasterxml.jackson.annotation.JsonIgnore;
import lombok.Data;

@Data
public class CourseChapter {

    private Long id;
    private Long courseId;
    private String title;
    private String content;
    private long contentVersion = 1;

    @JsonIgnore
    private String contentHash;

    private String videoUrl;
    private String materialUrl;
    private int sortOrder;
    private boolean published;
}
