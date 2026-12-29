package com.nchu.learningplatform.mapper;

import com.nchu.learningplatform.entity.UserCourse;
import java.util.List;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

@Mapper
public interface UserCourseMapper {
    int insert(UserCourse userCourse);

    List<UserCourse> findByUserId(@Param("userId") Long userId);

    List<UserCourse> findByCourseId(@Param("courseId") Long courseId);

    int deleteByUserIdAndCourseId(@Param("userId") Long userId, @Param("courseId") Long courseId);

    int deleteByCourseId(@Param("courseId") Long courseId);
}
