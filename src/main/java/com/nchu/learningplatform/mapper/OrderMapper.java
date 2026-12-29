package com.nchu.learningplatform.mapper;

import com.nchu.learningplatform.entity.CourseOrder;
import java.math.BigDecimal;
import java.util.Map;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

@Mapper
public interface OrderMapper {
    CourseOrder find(String number);
    Map<String, Object> course(long courseId);
    String number(@Param("userId") long userId, @Param("courseId") long courseId);
    void create(
        @Param("number") String number,
        @Param("userId") long userId,
        @Param("courseId") long courseId,
        @Param("amount") BigDecimal amount
    );
    void close(String number);
    int markPaid(@Param("number") String number, @Param("trade") String trade);
    String lockTrade(String number);
    void enroll(CourseOrder order);
}
