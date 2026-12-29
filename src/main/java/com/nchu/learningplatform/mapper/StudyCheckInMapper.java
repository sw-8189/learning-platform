package com.nchu.learningplatform.mapper;

import com.nchu.learningplatform.entity.StudyCheckIn;
import java.time.LocalDate;
import java.util.List;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

@Mapper
public interface StudyCheckInMapper {
    int insert(StudyCheckIn checkIn);

    int update(StudyCheckIn checkIn);

    StudyCheckIn findByUserIdAndDate(@Param("userId") Long userId, @Param("checkInDate") LocalDate checkInDate);

    List<StudyCheckIn> findByUserIdBetweenDates(
        @Param("userId") Long userId,
        @Param("startDate") LocalDate startDate,
        @Param("endDate") LocalDate endDate
    );

    List<StudyCheckIn> findByUserIdOrderByDateDesc(@Param("userId") Long userId);

    int countByUserIdBetweenDates(
        @Param("userId") Long userId,
        @Param("startDate") LocalDate startDate,
        @Param("endDate") LocalDate endDate
    );
}
