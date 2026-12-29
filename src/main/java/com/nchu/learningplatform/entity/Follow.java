package com.nchu.learningplatform.entity;

import java.time.LocalDateTime;
import lombok.Data;

@Data
public class Follow {

    private Long id;
    private Long followerId;
    private Long followingId;
    private LocalDateTime createTime;
}
