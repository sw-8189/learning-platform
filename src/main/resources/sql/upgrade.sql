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
