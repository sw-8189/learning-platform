package com.nchu.learningplatform.service;

import com.nchu.learningplatform.util.FileUploadUtils;
import java.awt.image.BufferedImage;
import java.io.IOException;
import java.io.InputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.*;
import javax.imageio.ImageIO;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

@Service
public class UploadService {

    private final Path avatarDirectory;

    public UploadService(@Value("${app.upload.avatar-dir:uploads/avatar}") String avatarDirectory) {
        this.avatarDirectory = Path.of(avatarDirectory).toAbsolutePath();
    }

    public String saveAvatar(MultipartFile avatar) throws IOException {
        if (avatar == null || avatar.isEmpty()) throw new IllegalArgumentException("未上传文件");
        if (avatar.getSize() > FileUploadUtils.MAX_AVATAR_SIZE) throw new IllegalArgumentException(
            "头像大小不能超过 2 MB"
        );
        if (!FileUploadUtils.isValidImageType(avatar.getOriginalFilename())) {
            throw new IllegalArgumentException("头像仅支持 JPG、JPEG、PNG、GIF 格式");
        }
        return "/uploads/avatar/" + store(avatar, avatarDirectory);
    }

    public Map<String, String> saveAttachment(MultipartFile file) throws IOException {
        String name = store(file, Path.of("uploads", "community").toAbsolutePath());
        return Map.of(
            "message",
            "附件已上传",
            "url",
            "/uploads/community/" + name,
            "fileName",
            Objects.requireNonNullElse(file.getOriginalFilename(), name)
        );
    }

    private String store(MultipartFile file, Path folder) throws IOException {
        Files.createDirectories(folder);
        String original = Objects.requireNonNullElse(file.getOriginalFilename(), "");
        int dot = original.lastIndexOf('.');
        String extension = dot < 0 ? "" : original.substring(dot);
        if (extension.contains("/") || extension.contains("\\")) throw new IllegalArgumentException("文件名无效");
        String filename = UUID.randomUUID() + extension;
        file.transferTo(folder.resolve(filename).toFile());
        return filename;
    }

    public String saveCourseImage(MultipartFile file) throws Exception {
        return FileUploadUtils.uploadFile(file, "uploads", "course");
    }

    private static final long MAX_SIZE = FileUploadUtils.MAX_COURSE_COVER_SIZE; // 5MB
    private static final int MIN_WIDTH = 200;
    private static final int MIN_HEIGHT = 120;

    public Map<String, Object> validateImage(MultipartFile file) {
        Map<String, Object> res = new HashMap<>();
        if (file == null || file.isEmpty()) {
            res.put("valid", false);
            res.put("message", "文件为空");
            return res;
        }

        if (file.getSize() > MAX_SIZE) {
            res.put("valid", false);
            res.put("message", "图片不能超过 5 MB");
            return res;
        }

        String originalFilename = file.getOriginalFilename();
        if (!FileUploadUtils.isValidImageType(originalFilename)) {
            res.put("valid", false);
            res.put("message", "仅支持 JPG、JPEG、PNG、GIF 格式");
            return res;
        }

        try (InputStream in = file.getInputStream()) {
            BufferedImage img = ImageIO.read(in);
            if (img == null) {
                res.put("valid", false);
                res.put("message", "无法识别图片，或图片已损坏");
                return res;
            }
            int w = img.getWidth();
            int h = img.getHeight();
            res.put("width", w);
            res.put("height", h);
            if (w < MIN_WIDTH || h < MIN_HEIGHT) {
                res.put("valid", false);
                res.put("message", String.format("图片过小，尺寸至少应为 %d×%d", MIN_WIDTH, MIN_HEIGHT));
                return res;
            }

            res.put("valid", true);
            res.put("message", "验证通过");
            return res;
        } catch (Exception e) {
            res.put("valid", false);
            res.put("message", "验证失败");
            return res;
        }
    }
}
