package com.nchu.learningplatform.service.impl;

import com.nchu.learningplatform.entity.StudyCheckIn;
import com.nchu.learningplatform.mapper.StudyCheckInMapper;
import com.nchu.learningplatform.service.StudyCheckInService;
import java.time.DayOfWeek;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

@Service
@RequiredArgsConstructor
public class StudyCheckInServiceImpl implements StudyCheckInService {

    private final StudyCheckInMapper studyCheckInMapper;

    @Override
    public Map<String, Object> getSummary(Long userId) {
        LocalDate today = LocalDate.now();
        LocalDate startDate = today.minusWeeks(13).with(DayOfWeek.MONDAY);
        LocalDate weekStart = today.with(DayOfWeek.MONDAY);
        LocalDate weekEnd = weekStart.plusDays(6);

        List<StudyCheckIn> checkIns = studyCheckInMapper.findByUserIdBetweenDates(userId, startDate, today);
        Set<LocalDate> checkedDates = new HashSet<>();
        Map<LocalDate, StudyCheckIn> checkInByDate = new HashMap<>();
        for (StudyCheckIn checkIn : checkIns) {
            checkedDates.add(checkIn.getCheckInDate());
            checkInByDate.put(checkIn.getCheckInDate(), checkIn);
        }

        boolean checkedToday = checkedDates.contains(today);
        List<StudyCheckIn> history = studyCheckInMapper.findByUserIdOrderByDateDesc(userId);
        int streakDays = calculateStreakDays(history, today, checkedToday);
        int thisWeekDays = studyCheckInMapper.countByUserIdBetweenDates(userId, weekStart, weekEnd);

        Map<String, Object> summary = new LinkedHashMap<>();
        summary.put("checkedToday", checkedToday);
        summary.put("streakDays", streakDays);
        summary.put("thisWeekDays", thisWeekDays);
        summary.put("weekGoal", 5);
        summary.put("today", today.toString());
        summary.put("reminder", buildReminder(checkedToday, !history.isEmpty(), streakDays));
        summary.put("heatmap", buildHeatmap(startDate, today, checkInByDate));
        summary.put("weekDays", List.of("周一", "周二", "周三", "周四", "周五", "周六", "周日"));

        StudyCheckIn todayCheckIn = checkInByDate.get(today);
        summary.put(
            "todayStudyMinutes",
            todayCheckIn != null ? normalizeStudyMinutes(todayCheckIn.getStudyMinutes()) : 0
        );
        summary.put("todayNote", todayCheckIn != null ? todayCheckIn.getNote() : "");

        return summary;
    }

    @Override
    public Map<String, Object> checkIn(Long userId, Integer studyMinutes, String note) {
        LocalDate today = LocalDate.now();
        StudyCheckIn checkIn = new StudyCheckIn();
        checkIn.setUserId(userId);
        checkIn.setCheckInDate(today);
        checkIn.setStudyMinutes(normalizeStudyMinutes(studyMinutes));
        checkIn.setNote(normalizeNote(note));
        studyCheckInMapper.insert(checkIn);
        return getSummary(userId);
    }

    private int calculateStreakDays(List<StudyCheckIn> allCheckIns, LocalDate today, boolean checkedToday) {
        Set<LocalDate> checkedDates = new HashSet<>();
        for (StudyCheckIn checkIn : allCheckIns) {
            checkedDates.add(checkIn.getCheckInDate());
        }

        LocalDate cursor = checkedToday ? today : today.minusDays(1);
        int streak = 0;
        while (checkedDates.contains(cursor)) {
            streak++;
            cursor = cursor.minusDays(1);
        }
        return streak;
    }

    private List<Map<String, Object>> buildHeatmap(
        LocalDate startDate,
        LocalDate today,
        Map<LocalDate, StudyCheckIn> checkInByDate
    ) {
        List<Map<String, Object>> heatmap = new ArrayList<>();
        for (LocalDate date = startDate; !date.isAfter(today); date = date.plusDays(1)) {
            StudyCheckIn checkIn = checkInByDate.get(date);
            Map<String, Object> day = new LinkedHashMap<>();
            day.put("date", date.toString());
            day.put("checked", checkIn != null);
            day.put("studyMinutes", checkIn == null ? 0 : normalizeStudyMinutes(checkIn.getStudyMinutes()));
            day.put("weekday", date.getDayOfWeek().getValue());
            heatmap.add(day);
        }
        return heatmap;
    }

    private String buildReminder(boolean checkedToday, boolean hasHistory, int streakDays) {
        if (checkedToday) {
            return "今日已打卡，明天继续！";
        }
        if (!hasHistory) return "完成第一次学习后，点击打卡，开始记录你的学习。";
        if (streakDays > 0) {
            return "今天还未打卡，学习后记得打卡，保持连续记录。";
        }
        return "上次连续打卡已中断。今天学习后重新开始吧！";
    }

    private int normalizeStudyMinutes(Integer studyMinutes) {
        if (studyMinutes == null || studyMinutes < 0) {
            return 0;
        }
        return Math.min(studyMinutes, 1440);
    }

    private String normalizeNote(String note) {
        if (note == null) {
            return "";
        }
        String trimmed = note.trim();
        return trimmed.length() > 255 ? trimmed.substring(0, 255) : trimmed;
    }
}
