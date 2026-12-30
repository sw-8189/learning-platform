package com.nchu.learningplatform.dto;

/** completed 为空表示仅保存位置，不改动完成状态。 */
public record StudyCheckpoint(int videoSeconds, int readPercent, int elapsedSeconds, Boolean completed,
                              String eventKey, boolean started) {
    public StudyCheckpoint(int videoSeconds, int readPercent, int elapsedSeconds, Boolean completed) {
        this(videoSeconds, readPercent, elapsedSeconds, completed, null, false);
    }
}
