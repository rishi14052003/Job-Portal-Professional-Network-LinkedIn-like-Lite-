-- Apply after the professional-network migration, which backfills user_id and its foreign key.
DROP PROCEDURE IF EXISTS upgrade_notification_inbox;
DELIMITER //
CREATE PROCEDURE upgrade_notification_inbox()
BEGIN
  IF EXISTS (SELECT 1 FROM notifications WHERE notification_type IS NULL OR notification_type NOT IN ('application_update','message','job_recommendation','system','like','comment','connection','endorsement')) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT='Resolve unknown notification types before upgrading the inbox';
  END IF;
  ALTER TABLE notifications MODIFY notification_type ENUM('application_update','message','job_recommendation','system','like','comment','connection','endorsement') NOT NULL DEFAULT 'system';
  IF NOT EXISTS (SELECT 1 FROM information_schema.statistics WHERE table_schema=DATABASE()
                 AND table_name='notifications' AND index_name='idx_notif_unread') THEN
    ALTER TABLE notifications ADD INDEX idx_notif_unread(user_id,is_read,created_at);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.statistics WHERE table_schema=DATABASE()
                 AND table_name='notifications' AND index_name='idx_notif_timeline') THEN
    ALTER TABLE notifications ADD INDEX idx_notif_timeline(user_id,created_at,id);
  END IF;
END//
DELIMITER ;
CALL upgrade_notification_inbox();
DROP PROCEDURE upgrade_notification_inbox;
