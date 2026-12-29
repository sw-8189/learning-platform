package com.nchu.learningplatform.service.impl;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

import com.nchu.learningplatform.entity.StudyCheckIn;
import com.nchu.learningplatform.mapper.StudyCheckInMapper;
import java.time.LocalDate;
import java.util.List;
import java.util.stream.IntStream;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

@ExtendWith(MockitoExtension.class)
class StudyCheckInServiceImplTest {

    @Mock
    StudyCheckInMapper mapper;

    @InjectMocks
    StudyCheckInServiceImpl service;

    @Test
    void streakSurvivesUntilMidnightAndCanExceedCalendarWindow() {
        var today = LocalDate.now();
        var history = IntStream.rangeClosed(1, 110)
            .mapToObj(i -> {
                var record = new StudyCheckIn();
                record.setCheckInDate(today.minusDays(i));
                return record;
            })
            .toList();
        var monday = today.minusDays(today.getDayOfWeek().getValue() - 1);
        when(mapper.findByUserIdBetweenDates(1L, monday.minusWeeks(13), today)).thenReturn(history);
        when(mapper.findByUserIdOrderByDateDesc(1L)).thenReturn(history);
        when(mapper.countByUserIdBetweenDates(1L, monday, monday.plusDays(6))).thenReturn(3);
        var summary = service.getSummary(1L);
        assertEquals(110, summary.get("streakDays"));
        assertEquals(false, summary.get("checkedToday"));
        assertEquals(3, summary.get("thisWeekDays"));
        assertEquals(91 + today.getDayOfWeek().getValue(), ((List<?>) summary.get("heatmap")).size());
        assertTrue(summary.get("reminder").toString().contains("今天还未打卡"));
    }

    @Test
    void firstTimeAndBrokenStreakHaveDifferentReminders() {
        assertTrue(service.getSummary(1L).get("reminder").toString().contains("第一次"));
        var record = new StudyCheckIn();
        record.setCheckInDate(LocalDate.now().minusDays(2));
        when(mapper.findByUserIdOrderByDateDesc(1L)).thenReturn(List.of(record));
        var summary = service.getSummary(1L);
        assertEquals(0, summary.get("streakDays"));
        assertTrue(summary.get("reminder").toString().contains("中断"));
    }
}
