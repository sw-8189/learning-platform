package com.nchu.learningplatform.dto;

import com.nchu.learningplatform.entity.CourseChapter;
import java.time.LocalDateTime;
import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class LessonView extends CourseChapter {

    private boolean completed;
    private int videoSeconds;
    private int readPercent;
    private long studySeconds;
    private LocalDateTime lastStudiedAt;
}
