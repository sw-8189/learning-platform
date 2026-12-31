package com.nchu.learningplatform.dto;


/** 同一候选课程的四种打分结果。字段顺序与推荐批次查询保持一致。 */
public record CourseScore(long courseId, double popular, double tags, double behavior, double linked, String reason) {}
