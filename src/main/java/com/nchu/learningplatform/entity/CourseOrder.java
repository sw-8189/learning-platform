package com.nchu.learningplatform.entity;

import java.math.BigDecimal;

public record CourseOrder(String number, long userId, long courseId, BigDecimal amount, String state, String tradeNo) {}
