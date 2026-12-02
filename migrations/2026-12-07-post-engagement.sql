-- Apply after the professional-network migration with API writes paused.
DROP PROCEDURE IF EXISTS upgrade_post_engagement;
DELIMITER //
CREATE PROCEDURE upgrade_post_engagement()
BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema=DATABASE()
                 AND table_name='posts' AND column_name='repost_count') THEN
    ALTER TABLE posts ADD COLUMN repost_count INT NOT NULL DEFAULT 0;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema=DATABASE()
                 AND table_name='post_comments' AND column_name='like_count') THEN
    ALTER TABLE post_comments ADD COLUMN like_count INT NOT NULL DEFAULT 0;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.statistics WHERE table_schema=DATABASE()
                 AND table_name='posts' AND index_name='idx_content') THEN
    ALTER TABLE posts ADD FULLTEXT INDEX idx_content(content);
  END IF;
  UPDATE posts p SET repost_count=(SELECT COUNT(*) FROM reposts r WHERE r.post_id=p.id);
END//
DELIMITER ;
CALL upgrade_post_engagement();
DROP PROCEDURE upgrade_post_engagement;

DROP TRIGGER IF EXISTS increment_repost_count;
CREATE TRIGGER increment_repost_count AFTER INSERT ON reposts FOR EACH ROW
  UPDATE posts SET repost_count=repost_count+1 WHERE id=NEW.post_id;
DROP TRIGGER IF EXISTS decrement_repost_count;
CREATE TRIGGER decrement_repost_count AFTER DELETE ON reposts FOR EACH ROW
  UPDATE posts SET repost_count=GREATEST(repost_count-1,0) WHERE id=OLD.post_id;
