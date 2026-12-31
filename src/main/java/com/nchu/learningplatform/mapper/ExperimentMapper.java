package com.nchu.learningplatform.mapper;

import com.nchu.learningplatform.entity.Course;
import java.util.List;

public interface ExperimentMapper {
    List<Course> catalog();
    List<RecommendationMapper.Joins> recent();
}
