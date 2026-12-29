package com.nchu.learningplatform.controller;

import com.nchu.learningplatform.service.UploadService;
import java.util.HashMap;
import java.util.Map;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

@RestController
@RequiredArgsConstructor
@RequestMapping("/api/upload/image")
public class UploadController {

    private final UploadService uploads;

    @PostMapping("/validate")
    public Map<String, Object> validateImage(@RequestParam("file") MultipartFile file) {
        return uploads.validateImage(file);
    }

    @PostMapping("")
    public ResponseEntity<Map<String, Object>> uploadImage(@RequestParam("file") MultipartFile file) {
        Map<String, Object> res = new HashMap<>();
        if (file == null || file.isEmpty()) {
            res.put("error", "文件为空");
            return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(res);
        }

        try {
            // 保存到 uploads/course 子目录
            String url = uploads.saveCourseImage(file);
            res.put("url", url);
            return ResponseEntity.ok(res);
        } catch (IllegalArgumentException iae) {
            res.put("error", iae.getMessage());
            return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(res);
        } catch (Exception e) {
            res.put("error", "上传失败：" + e.getMessage());
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).body(res);
        }
    }
}
