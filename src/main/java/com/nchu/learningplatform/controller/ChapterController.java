package com.nchu.learningplatform.controller;

import com.nchu.learningplatform.dto.ChapterForm;
import com.nchu.learningplatform.dto.ChapterSummary;
import com.nchu.learningplatform.dto.LessonView;
import com.nchu.learningplatform.dto.StudyCheckpoint;
import com.nchu.learningplatform.entity.CourseChapter;
import com.nchu.learningplatform.service.AdminService;
import com.nchu.learningplatform.service.ChapterService;
import com.nchu.learningplatform.service.SessionService;
import java.util.List;
import java.util.Map;
import java.util.NoSuchElementException;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/courses/{courseId}")
@RequiredArgsConstructor
public class ChapterController {

    private final SessionService sessions;
    private final ChapterService chapters;
    private final AdminService admins;

    private long signedIn(String token) {
        Long id = sessions.getUserIdByToken(token);
        if (id == null) throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "请重新登录");
        return id;
    }

    private void requireAdmin(String token) {
        if (!admins.isAdmin(signedIn(token))) throw new SecurityException("仅管理员可管理章节");
    }

    @GetMapping("/outline")
    public List<ChapterSummary> outline(@PathVariable long courseId) {
        return chapters.outline(courseId);
    }

    @GetMapping("/chapters")
    public List<CourseChapter> list(
        @RequestHeader(value = "Authorization", required = false) String token,
        @PathVariable long courseId
    ) {
        requireAdmin(token);
        return chapters.list(courseId);
    }

    @PostMapping("/chapters")
    @ResponseStatus(HttpStatus.CREATED)
    public CourseChapter create(
        @RequestHeader(value = "Authorization", required = false) String token,
        @PathVariable long courseId,
        @RequestBody ChapterForm form
    ) {
        requireAdmin(token);
        return chapters.save(courseId, null, form);
    }

    @PutMapping("/chapters/{id}")
    public CourseChapter edit(
        @RequestHeader(value = "Authorization", required = false) String token,
        @PathVariable long courseId,
        @PathVariable long id,
        @RequestBody ChapterForm form
    ) {
        requireAdmin(token);
        return chapters.save(courseId, id, form);
    }

    @PutMapping("/chapters/{id}/position")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void move(
        @RequestHeader(value = "Authorization", required = false) String token,
        @PathVariable long courseId,
        @PathVariable long id,
        @RequestParam int position
    ) {
        requireAdmin(token);
        chapters.move(courseId, id, position);
    }

    @DeleteMapping("/chapters/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(
        @RequestHeader(value = "Authorization", required = false) String token,
        @PathVariable long courseId,
        @PathVariable long id
    ) {
        requireAdmin(token);
        chapters.delete(courseId, id);
    }

    @GetMapping("/classroom")
    public List<LessonView> classroom(
        @RequestHeader(value = "Authorization", required = false) String token,
        @PathVariable long courseId
    ) {
        return chapters.classroom(courseId, signedIn(token));
    }

    @PostMapping("/chapters/{id}/progress")
    public Map<String, Boolean> record(
        @RequestHeader(value = "Authorization", required = false) String token,
        @PathVariable long courseId,
        @PathVariable long id,
        @RequestBody StudyCheckpoint point
    ) {
        chapters.record(courseId, id, signedIn(token), point);
        return Map.of("saved", true);
    }

    @ExceptionHandler({ IllegalArgumentException.class, NoSuchElementException.class, SecurityException.class })
    ResponseEntity<?> error(RuntimeException error) {
        var status =
            error instanceof SecurityException
                ? HttpStatus.FORBIDDEN
                : error instanceof NoSuchElementException
                  ? HttpStatus.NOT_FOUND
                  : HttpStatus.BAD_REQUEST;
        return ResponseEntity.status(status).body(Map.of("message", error.getMessage()));
    }
}
