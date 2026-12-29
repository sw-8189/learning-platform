package com.nchu.learningplatform.dto;

import com.nchu.learningplatform.entity.Course;
import java.time.LocalDateTime;
import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class EnrolledCourse extends Course {

    private int chapterCount;
    private int completedCount;
    private long studySeconds;
    private LocalDateTime lastStudiedAt;
}
