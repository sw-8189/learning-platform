-- MySQL 8, read only. Run on the selected database before and after migration.
SELECT DATABASE() AS db_name, VERSION() AS mysql_version;
SELECT COUNT(*) AS chapters, COUNT(DISTINCT course_id) AS courses,
       SUM(published) AS published_chapters FROM course_chapter;
SELECT COUNT(*) AS progress_rows, SUM(completed) AS completed_chapters,
       SUM(study_seconds) AS total_seconds FROM chapter_progress;

-- No names, contact details, passwords or student answers in the report.
SELECT c.id, c.title, c.price, COUNT(DISTINCT ch.id) AS chapters,
       COUNT(DISTINCT CASE WHEN u.status = 'ACTIVE' AND u.role = 'USER' THEN u.id END) AS active_enrolled
FROM course c
LEFT JOIN course_chapter ch ON ch.course_id = c.id
LEFT JOIN user_course uc ON uc.course_id = c.id
LEFT JOIN user u ON u.id = uc.user_id
WHERE c.id IN (1, 2, 4, 5, 11)
GROUP BY c.id, c.title, c.price ORDER BY c.id;

SELECT ch.course_id, ch.id, ch.title, ch.published, ch.sort_order,
       CHAR_LENGTH(ch.content) AS chars, SHA2(ch.content, 256) AS body_hash,
       COUNT(*) OVER (PARTITION BY ch.course_id, ch.title) AS same_title_count
FROM course_chapter ch WHERE ch.course_id IN (1, 2, 4, 5, 11)
ORDER BY ch.course_id, ch.sort_order, ch.id;

SELECT COUNT(*) AS orphan_enrollments
FROM user_course uc LEFT JOIN user u ON u.id = uc.user_id
LEFT JOIN course c ON c.id = uc.course_id
WHERE u.id IS NULL OR c.id IS NULL;
