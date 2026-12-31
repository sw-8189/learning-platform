CREATE TABLE IF NOT EXISTS study_check_in (
                                id BIGINT PRIMARY KEY AUTO_INCREMENT,
                                user_id BIGINT NOT NULL,
                                check_in_date DATE NOT NULL,
                                study_minutes INT DEFAULT 0,
                                note VARCHAR(255),
                                create_time DATETIME DEFAULT CURRENT_TIMESTAMP,
                                update_time DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
                                UNIQUE KEY uk_user_check_in_date (user_id, check_in_date),
                                KEY idx_user_id (user_id),
                                KEY idx_check_in_date (check_in_date)
);

CREATE TABLE IF NOT EXISTS course_order (
    order_no CHAR(32) PRIMARY KEY,
    user_id BIGINT NOT NULL,
    course_id BIGINT NOT NULL,
    amount DECIMAL(10,2) NOT NULL,
    state VARCHAR(16) NOT NULL DEFAULT 'PENDING',
    trade_no VARCHAR(64) UNIQUE,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    paid_at DATETIME,
    UNIQUE KEY uk_purchase (user_id, course_id)
);

CREATE TABLE IF NOT EXISTS course_chapter (
    id BIGINT PRIMARY KEY AUTO_INCREMENT,
    course_id BIGINT NOT NULL,
    title VARCHAR(120) NOT NULL,
    content MEDIUMTEXT NOT NULL,
    content_version BIGINT NOT NULL DEFAULT 1,
    content_hash CHAR(64) GENERATED ALWAYS AS (SHA2(content, 256)) VIRTUAL,
    video_url VARCHAR(2048),
    material_url VARCHAR(2048),
    sort_order INT NOT NULL,
    published BOOLEAN NOT NULL DEFAULT FALSE,
    INDEX idx_chapter_order (course_id, sort_order, id),
    CONSTRAINT fk_chapter_course FOREIGN KEY (course_id) REFERENCES course(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS knowledge_chunk (
    id BIGINT PRIMARY KEY AUTO_INCREMENT,
    chapter_id BIGINT NOT NULL,
    content_version BIGINT NOT NULL,
    source_hash CHAR(64) NOT NULL,
    ordinal INT NOT NULL,
    source_anchor INT NOT NULL,
    body MEDIUMTEXT NOT NULL,
    embedding BLOB NOT NULL,
    encoder_version VARCHAR(96) NOT NULL,
    UNIQUE KEY uk_knowledge (chapter_id, content_version, ordinal, encoder_version),
    CONSTRAINT fk_chunk_chapter FOREIGN KEY (chapter_id) REFERENCES course_chapter(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS tutor_request (
    id CHAR(36) PRIMARY KEY,
    user_id BIGINT NOT NULL,
    chapter_id BIGINT NOT NULL,
    status VARCHAR(32) NOT NULL,
    model_version VARCHAR(128),
    retrieval_version VARCHAR(128) NOT NULL,
    citation_refs VARCHAR(256) NOT NULL,
    latency_ms BIGINT NOT NULL,
    rating BOOLEAN,
    created_at DATETIME(3) NOT NULL,
    INDEX idx_tutor_user (user_id, created_at),
    FOREIGN KEY (user_id) REFERENCES user(id) ON DELETE CASCADE,
    FOREIGN KEY (chapter_id) REFERENCES course_chapter(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS profile_consent (
    user_id BIGINT PRIMARY KEY,
    enabled BOOLEAN NOT NULL DEFAULT FALSE,
    revision BIGINT NOT NULL DEFAULT 0,
    changed_at DATETIME(3),
    cleared_at DATETIME(3),
    FOREIGN KEY (user_id) REFERENCES user(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS learning_event (
    id BIGINT PRIMARY KEY AUTO_INCREMENT,
    event_key VARCHAR(128) NOT NULL,
    user_id BIGINT NOT NULL,
    course_id BIGINT NOT NULL,
    chapter_id BIGINT,
    event_type VARCHAR(20) NOT NULL,
    amount INT NOT NULL,
    batch_id CHAR(36),
    occurred_at DATETIME(3) NOT NULL,
    UNIQUE KEY uk_learning_event (user_id,event_key),
    INDEX idx_learning_time (user_id,occurred_at),
    INDEX idx_course_activity (course_id,event_type,occurred_at),
    FOREIGN KEY (user_id) REFERENCES user(id) ON DELETE CASCADE,
    FOREIGN KEY (course_id) REFERENCES course(id) ON DELETE CASCADE,
    FOREIGN KEY (chapter_id) REFERENCES course_chapter(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS question_topic (
    user_id BIGINT NOT NULL,
    request_id CHAR(36) NOT NULL,
    topic VARCHAR(64) NOT NULL,
    weight DOUBLE NOT NULL,
    occurred_at DATETIME(3) NOT NULL,
    consent_revision BIGINT NOT NULL,
    PRIMARY KEY (request_id,topic),
    INDEX idx_topic_time (user_id,occurred_at),
    FOREIGN KEY (user_id) REFERENCES user(id) ON DELETE CASCADE,
    FOREIGN KEY (request_id) REFERENCES tutor_request(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS recommendation_batch (
    id CHAR(36) PRIMARY KEY,
    user_id BIGINT NOT NULL,
    as_of DATETIME(3) NOT NULL,
    algorithm_version VARCHAR(64) NOT NULL,
    candidate_version VARCHAR(64) NOT NULL,
    config_version VARCHAR(128) NOT NULL,
    revision BIGINT NOT NULL,
    INDEX idx_batch_user (user_id,as_of),
    FOREIGN KEY (user_id) REFERENCES user(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS recommendation_item (
    batch_id CHAR(36) NOT NULL,
    course_id BIGINT NOT NULL,
    rank_no INT NOT NULL,
    score DOUBLE NOT NULL,
    popular DOUBLE NOT NULL,
    tag_score DOUBLE NOT NULL,
    behavior_score DOUBLE NOT NULL,
    reason_type VARCHAR(120) NOT NULL,
    PRIMARY KEY(batch_id,course_id),
    UNIQUE KEY uk_batch_rank (batch_id,rank_no),
    FOREIGN KEY (batch_id) REFERENCES recommendation_batch(id) ON DELETE CASCADE,
    FOREIGN KEY (course_id) REFERENCES course(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS blind_trial (
    trial_code CHAR(36) PRIMARY KEY,
    user_id BIGINT NOT NULL UNIQUE,
    state VARCHAR(24) NOT NULL,
    revision BIGINT NOT NULL,
    linked_left BOOLEAN NOT NULL,
    snapshot JSON,
    config_version VARCHAR(120),
    choice VARCHAR(12),
    reason_rating TINYINT,
    suggestion VARCHAR(32),
    started_at DATETIME(3) NOT NULL,
    paired_at DATETIME(3),
    answered_at DATETIME(3),
    FOREIGN KEY (user_id) REFERENCES user(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS trial_citation_rating (
    request_id CHAR(36) PRIMARY KEY,
    supported BOOLEAN NOT NULL,
    FOREIGN KEY (request_id) REFERENCES tutor_request(id) ON DELETE CASCADE
);

-- A separate marker keeps deliberately emptied courses empty on restart.
CREATE TABLE IF NOT EXISTS chapter_import (
    course_id BIGINT PRIMARY KEY,
    CONSTRAINT fk_import_course FOREIGN KEY (course_id) REFERENCES course(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS chapter_progress (
    user_id BIGINT NOT NULL,
    chapter_id BIGINT NOT NULL,
    completed BOOLEAN NOT NULL DEFAULT FALSE,
    video_seconds INT NOT NULL DEFAULT 0,
    read_percent INT NOT NULL DEFAULT 0,
    study_seconds BIGINT NOT NULL DEFAULT 0,
    last_studied_at DATETIME(3) NOT NULL,
    PRIMARY KEY (user_id, chapter_id),
    INDEX idx_recent_study (user_id, last_studied_at),
    CONSTRAINT fk_progress_user FOREIGN KEY (user_id) REFERENCES user(id) ON DELETE CASCADE,
    CONSTRAINT fk_progress_chapter FOREIGN KEY (chapter_id) REFERENCES course_chapter(id) ON DELETE CASCADE
);
