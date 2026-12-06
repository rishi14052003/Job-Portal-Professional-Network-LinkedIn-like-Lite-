CREATE TABLE IF NOT EXISTS image_deletions (
  object_key VARCHAR(500) PRIMARY KEY, queued_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS work_experience (
  id INT PRIMARY KEY AUTO_INCREMENT, user_id INT NOT NULL, company_name VARCHAR(255) NOT NULL,
  role VARCHAR(255) NOT NULL, start_date DATE NOT NULL, end_date DATE, description TEXT,
  FOREIGN KEY (user_id) REFERENCES user_login(id) ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS education (
  id INT PRIMARY KEY AUTO_INCREMENT, user_id INT NOT NULL, institution VARCHAR(255) NOT NULL,
  degree VARCHAR(255), field_of_study VARCHAR(255), start_year INT, end_year INT,
  FOREIGN KEY (user_id) REFERENCES user_login(id) ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS skill_endorsements (
  endorsed_user_id INT NOT NULL, endorser_user_id INT NOT NULL, skill VARCHAR(100) NOT NULL,
  PRIMARY KEY (endorsed_user_id, endorser_user_id, skill),
  FOREIGN KEY (endorsed_user_id) REFERENCES user_login(id) ON DELETE CASCADE,
  FOREIGN KEY (endorser_user_id) REFERENCES user_login(id) ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS connections (
  id INT PRIMARY KEY AUTO_INCREMENT, requester_id INT NOT NULL, receiver_id INT NOT NULL,
  status ENUM('pending','accepted','rejected') NOT NULL DEFAULT 'pending',
  pair_low INT GENERATED ALWAYS AS (LEAST(requester_id,receiver_id)) VIRTUAL,
  pair_high INT GENERATED ALWAYS AS (GREATEST(requester_id,receiver_id)) VIRTUAL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY connection_pair (pair_low,pair_high),
  INDEX (requester_id,status), INDEX (receiver_id,status),
  FOREIGN KEY (requester_id) REFERENCES user_login(id) ON DELETE CASCADE,
  FOREIGN KEY (receiver_id) REFERENCES user_login(id) ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS posts (
  id INT PRIMARY KEY AUTO_INCREMENT, user_id INT NOT NULL, content TEXT NOT NULL, image_url VARCHAR(500),
  visibility ENUM('public','connections') NOT NULL DEFAULT 'connections',
  like_count INT NOT NULL DEFAULT 0, comment_count INT NOT NULL DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP, updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX (created_at,id), INDEX (user_id,created_at,id),
  FOREIGN KEY (user_id) REFERENCES user_login(id) ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS post_likes (
  post_id INT NOT NULL, user_id INT NOT NULL, PRIMARY KEY(post_id,user_id),
  FOREIGN KEY(post_id) REFERENCES posts(id) ON DELETE CASCADE,
  FOREIGN KEY(user_id) REFERENCES user_login(id) ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS reposts (
  post_id INT NOT NULL, user_id INT NOT NULL, created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY(post_id,user_id), FOREIGN KEY(post_id) REFERENCES posts(id) ON DELETE CASCADE,
  FOREIGN KEY(user_id) REFERENCES user_login(id) ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS post_comments (
  id INT PRIMARY KEY AUTO_INCREMENT, post_id INT NOT NULL, user_id INT NOT NULL, parent_comment_id INT,
  content TEXT NOT NULL, created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY(post_id) REFERENCES posts(id) ON DELETE CASCADE,
  FOREIGN KEY(user_id) REFERENCES user_login(id) ON DELETE CASCADE,
  FOREIGN KEY(parent_comment_id) REFERENCES post_comments(id) ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS conversations (
  id INT PRIMARY KEY AUTO_INCREMENT, low_id INT NOT NULL, high_id INT NOT NULL,
  updated_at TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP(6), UNIQUE KEY(low_id, high_id),
  FOREIGN KEY(low_id) REFERENCES user_login(id) ON DELETE CASCADE,
  FOREIGN KEY(high_id) REFERENCES user_login(id) ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS conversation_participants (
  conversation_id INT NOT NULL, user_id INT NOT NULL, last_read_at TIMESTAMP NULL,
  PRIMARY KEY(conversation_id,user_id), INDEX(user_id,conversation_id),
  FOREIGN KEY(conversation_id) REFERENCES conversations(id) ON DELETE CASCADE,
  FOREIGN KEY(user_id) REFERENCES user_login(id) ON DELETE CASCADE
);

DROP PROCEDURE IF EXISTS upgrade_network;
DELIMITER //
CREATE PROCEDURE upgrade_network()
BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema=DATABASE() AND table_name='user_details' AND column_name='headline') THEN
    ALTER TABLE user_details ADD headline VARCHAR(220), ADD about TEXT, ADD profile_photo_url VARCHAR(500),
        ADD profile_views BIGINT UNSIGNED NOT NULL DEFAULT 0, ADD open_to_work BOOLEAN NOT NULL DEFAULT FALSE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema=DATABASE() AND table_name='messages' AND column_name='conversation_id') THEN
    ALTER TABLE messages ADD conversation_id INT, ADD sender_id INT,
        ADD FOREIGN KEY (conversation_id) REFERENCES conversations(id) ON DELETE CASCADE,
        ADD FOREIGN KEY (sender_id) REFERENCES user_login(id) ON DELETE CASCADE,
        ADD INDEX thread_messages(conversation_id,id);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema=DATABASE() AND table_name='notifications' AND column_name='user_id') THEN
    ALTER TABLE notifications ADD user_id INT, ADD FOREIGN KEY (user_id) REFERENCES user_login(id) ON DELETE CASCADE,
        ADD INDEX notification_inbox(user_id,is_read,id), ADD INDEX notification_retention(is_read,created_at),
        MODIFY notification_type VARCHAR(32) NOT NULL DEFAULT 'system';
  END IF;
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema=DATABASE() AND table_name='notifications' AND column_name='user_email') THEN
    UPDATE notifications n JOIN user_login u ON u.user_email=n.user_email SET n.user_id=u.id WHERE n.user_id IS NULL;
    IF EXISTS (SELECT 1 FROM notifications WHERE user_id IS NULL) THEN
      SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT='Resolve notifications without a matching account before retrying';
    END IF;
    ALTER TABLE notifications DROP FOREIGN KEY fk_notifications_user_email, DROP COLUMN user_email;
  END IF;
END//
DELIMITER ;
CALL upgrade_network();
DROP PROCEDURE upgrade_network;

INSERT INTO conversations (low_id,high_id,updated_at)
SELECT LEAST(s.id,r.id), GREATEST(s.id,r.id), MAX(m.sent_at) FROM messages m
JOIN user_login s ON s.user_email=m.sender_email JOIN user_login r ON r.user_email=m.receiver_email
WHERE m.conversation_id IS NULL GROUP BY LEAST(s.id,r.id), GREATEST(s.id,r.id)
ON DUPLICATE KEY UPDATE updated_at=GREATEST(conversations.updated_at,VALUES(updated_at));
INSERT IGNORE INTO conversation_participants(conversation_id,user_id) SELECT id,low_id FROM conversations;
INSERT IGNORE INTO conversation_participants(conversation_id,user_id) SELECT id,high_id FROM conversations;
UPDATE messages m JOIN user_login s ON s.user_email=m.sender_email JOIN user_login r ON r.user_email=m.receiver_email
JOIN conversations c ON c.low_id=LEAST(s.id,r.id) AND c.high_id=GREATEST(s.id,r.id)
SET m.conversation_id=c.id,m.sender_id=s.id WHERE m.conversation_id IS NULL;

DROP TRIGGER IF EXISTS count_post_likes_insert;
CREATE TRIGGER count_post_likes_insert AFTER INSERT ON post_likes FOR EACH ROW
  UPDATE posts SET like_count = like_count + 1 WHERE id = NEW.post_id;
DROP TRIGGER IF EXISTS count_post_likes_delete;
CREATE TRIGGER count_post_likes_delete AFTER DELETE ON post_likes FOR EACH ROW
  UPDATE posts SET like_count = like_count - 1 WHERE id = OLD.post_id;
DROP TRIGGER IF EXISTS count_post_comments_insert;
CREATE TRIGGER count_post_comments_insert AFTER INSERT ON post_comments FOR EACH ROW
  UPDATE posts SET comment_count = comment_count + 1 WHERE id = NEW.post_id;
DROP TRIGGER IF EXISTS count_post_comments_delete;
CREATE TRIGGER count_post_comments_delete AFTER DELETE ON post_comments FOR EACH ROW
  UPDATE posts SET comment_count = comment_count - 1 WHERE id = OLD.post_id;
