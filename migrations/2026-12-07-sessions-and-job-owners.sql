CREATE TABLE IF NOT EXISTS refresh_tokens (
    token_hash BINARY(32) PRIMARY KEY,
    user_id INT NOT NULL,
    session_version INT UNSIGNED NOT NULL,
    expires_at DATETIME NOT NULL,
    INDEX idx_refresh_expiry (expires_at),
    FOREIGN KEY (user_id) REFERENCES user_login(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- Pause job writes during migration. Check unresolved owners before discarding email.
DROP PROCEDURE IF EXISTS migrate_job_owners;
DELIMITER //
CREATE PROCEDURE migrate_job_owners()
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = DATABASE()
               AND table_name = 'jobs' AND column_name = 'user_email') THEN
        UPDATE jobs j JOIN user_login u ON u.user_email = j.user_email
        SET j.company_id = u.id WHERE j.company_id IS NULL;
        IF EXISTS (SELECT 1 FROM jobs j LEFT JOIN user_login u ON u.id = j.company_id
                   WHERE u.id IS NULL OR u.user_email <> j.user_email) THEN
            SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Resolve jobs with missing or conflicting owners before rerunning';
        END IF;
        ALTER TABLE jobs MODIFY company_id INT NOT NULL,
            ADD CONSTRAINT fk_jobs_owner FOREIGN KEY (company_id) REFERENCES user_login(id) ON DELETE CASCADE,
            DROP COLUMN user_email;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM information_schema.table_constraints WHERE constraint_schema = DATABASE()
                   AND table_name = 'job_applications' AND constraint_name = 'fk_job_applications_user_email') THEN
        ALTER TABLE job_applications ADD CONSTRAINT fk_job_applications_user_email FOREIGN KEY (user_email) REFERENCES user_login(user_email) ON DELETE CASCADE;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM information_schema.table_constraints WHERE constraint_schema = DATABASE()
                   AND table_name = 'saved_jobs' AND constraint_name = 'fk_saved_jobs_user_email') THEN
        ALTER TABLE saved_jobs ADD CONSTRAINT fk_saved_jobs_user_email FOREIGN KEY (user_email) REFERENCES user_login(user_email) ON DELETE CASCADE;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM information_schema.table_constraints WHERE constraint_schema = DATABASE()
                   AND table_name = 'messages' AND constraint_name = 'fk_messages_sender_email') THEN
        ALTER TABLE messages ADD CONSTRAINT fk_messages_sender_email FOREIGN KEY (sender_email) REFERENCES user_login(user_email) ON DELETE CASCADE;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM information_schema.table_constraints WHERE constraint_schema = DATABASE()
                   AND table_name = 'messages' AND constraint_name = 'fk_messages_receiver_email') THEN
        ALTER TABLE messages ADD CONSTRAINT fk_messages_receiver_email FOREIGN KEY (receiver_email) REFERENCES user_login(user_email) ON DELETE CASCADE;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM information_schema.table_constraints WHERE constraint_schema = DATABASE()
                   AND table_name = 'notifications' AND constraint_name = 'fk_notifications_user_email') THEN
        ALTER TABLE notifications ADD CONSTRAINT fk_notifications_user_email FOREIGN KEY (user_email) REFERENCES user_login(user_email) ON DELETE CASCADE;
    END IF;
END//
DELIMITER ;
CALL migrate_job_owners();
DROP PROCEDURE migrate_job_owners;
