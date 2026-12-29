package com.nchu.learningplatform.entity;

import java.time.LocalDateTime;
import lombok.Data;

@Data
public class Favorite {

    private Long id;
    private Long postId;
    private Long userId;
    private LocalDateTime createTime;
}
