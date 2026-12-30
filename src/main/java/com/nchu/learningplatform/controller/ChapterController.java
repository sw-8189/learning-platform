package com.nchu.learningplatform.controller;

import com.nchu.learningplatform.dto.ChapterForm;
import com.nchu.learningplatform.dto.ChapterSummary;
import com.nchu.learningplatform.dto.LessonView;
import com.nchu.learningplatform.dto.StudyCheckpoint;
import com.nchu.learningplatform.entity.CourseChapter;
import com.nchu.learningplatform.service.ChapterAccess;
import com.nchu.learningplatform.service.ChapterService;
import java.util.List;
import java.util.Map;
import java.util.NoSuchElementException;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/courses/{courseId}")
@RequiredArgsConstructor
public class ChapterController {

    private final ChapterAccess access;
    private final ChapterService chapters;

    @GetMapping("/outline")
    public List<ChapterSummary> outline(@PathVariable long courseId) {
        return chapters.outline(courseId);
    }

    @GetMapping("/chapters")
    public List<CourseChapter> list(
        @RequestHeader(value = "Authorization", required = false) String token,
        @PathVariable long courseId
    ) {
        access.requireAdmin(token);
        return chapters.list(courseId);
    }

    @PostMapping("/chapters")
    @ResponseStatus(HttpStatus.CREATED)
    public CourseChapter create(
        @RequestHeader(value = "Authorization", required = false) String token,
        @PathVariable long courseId,
        @RequestBody ChapterForm form
    ) {
        access.requireAdmin(token);
        return chapters.save(courseId, null, form);
    }

    @PutMapping("/chapters/{id}")
    public CourseChapter edit(
        @RequestHeader(value = "Authorization", required = false) String token,
        @PathVariable long courseId,
        @PathVariable long id,
        @RequestBody ChapterForm form
    ) {
        access.requireAdmin(token);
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
        access.requireAdmin(token);
        chapters.move(courseId, id, position);
    }

    @DeleteMapping("/chapters/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(
        @RequestHeader(value = "Authorization", required = false) String token,
        @PathVariable long courseId,
        @PathVariable long id
    ) {
        access.requireAdmin(token);
        chapters.delete(courseId, id);
    }

    @GetMapping("/classroom")
    public List<LessonView> classroom(
        @RequestHeader(value = "Authorization", required = false) String token,
        @PathVariable long courseId
    ) {
        return chapters.classroom(courseId, access.signedIn(token));
    }

    @PostMapping("/chapters/{id}/progress")
    public Map<String, Boolean> record(
        @RequestHeader(value = "Authorization", required = false) String token,
        @PathVariable long courseId,
        @PathVariable long id,
        @RequestBody StudyCheckpoint point
    ) {
        chapters.record(courseId, id, access.signedIn(token), point);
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
