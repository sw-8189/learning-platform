package com.nchu.learningplatform.service;

import com.nchu.learningplatform.dto.EnrolledCourse;
import com.nchu.learningplatform.dto.PageResult;
import com.nchu.learningplatform.entity.Course;
import java.util.List;

public interface CourseService {
    PageResult<Course> pageQuery(
        Integer page,
        Integer size,
        String keyword,
        String learningPreference,
        String courseInterest,
        String learningGoal
    );

    Course getById(Long id);

    void joinCourse(Long userId, Long courseId);

    void quitCourse(Long userId, Long courseId);

    PageResult<Course> getRecommendedCourses(Long userId, Integer page, Integer size);
    List<EnrolledCourse> getEnrolledCourses(Long userId);
}
