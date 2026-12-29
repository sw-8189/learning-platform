package com.nchu.learningplatform.dto;

/** completed 为空表示仅保存位置，不改动完成状态。 */
public record StudyCheckpoint(int videoSeconds, int readPercent, int elapsedSeconds, Boolean completed) {}
