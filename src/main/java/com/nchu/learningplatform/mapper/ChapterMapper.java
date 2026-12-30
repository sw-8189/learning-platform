package com.nchu.learningplatform.mapper;

import com.nchu.learningplatform.dto.ChapterSummary;
import com.nchu.learningplatform.dto.LessonView;
import com.nchu.learningplatform.dto.StudyCheckpoint;
import com.nchu.learningplatform.entity.Course;
import com.nchu.learningplatform.entity.CourseChapter;
import java.util.List;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

@Mapper
public interface ChapterMapper {
    List<Course> pendingOutlines();
    int markImported(long courseId);
    Long lockCourse(long courseId);
    String importedCourseTitle(long courseId);
    int upgradeLesson(@Param("chapter") CourseChapter chapter, @Param("body") String body);
    List<CourseChapter> list(long courseId);
    List<ChapterSummary> outline(long courseId);
    void insert(CourseChapter chapter);
    void update(CourseChapter chapter);
    void move(@Param("id") long id, @Param("position") int position);
    void delete(long id);
    boolean enrolled(@Param("courseId") long courseId, @Param("userId") long userId);
    List<LessonView> lessons(@Param("courseId") long courseId, @Param("userId") long userId);
    int saveProgress(
        @Param("courseId") long courseId,
        @Param("id") long id,
        @Param("userId") long userId,
        @Param("point") StudyCheckpoint point
    );
    boolean available(@Param("courseId") long courseId, @Param("id") long id, @Param("userId") long userId);
}
