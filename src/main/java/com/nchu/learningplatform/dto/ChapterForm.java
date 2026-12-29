package com.nchu.learningplatform.dto;

/** 课程归属和排序只由服务端控制。 */
public record ChapterForm(String title, String content, String videoUrl, String materialUrl, boolean published) {}
