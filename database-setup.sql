-- =====================================================
-- Workaholic Job Portal - Database Setup Script
-- =====================================================
-- This script creates the complete database structure
-- for the Workaholic job portal application.
-- =====================================================

-- Create the main database
CREATE DATABASE IF NOT EXISTS workaholic 
CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- Use the workaholic database
USE workaholic;

-- =====================================================
-- USER AUTHENTICATION TABLES
-- =====================================================

-- User login credentials table
-- Stores authentication information for all users
CREATE TABLE IF NOT EXISTS user_login (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_email VARCHAR(255) NOT NULL UNIQUE,
    password VARCHAR(255) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    
    -- Indexes for performance
    INDEX idx_user_email (user_email),
    INDEX idx_created_at (created_at)
);

CREATE TABLE IF NOT EXISTS password_recovery (
    user_id INT PRIMARY KEY,
    token_hash BINARY(32) UNIQUE,
    expires_at DATETIME,
    session_version INT UNSIGNED NOT NULL DEFAULT 0,
    FOREIGN KEY (user_id) REFERENCES user_login(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS refresh_tokens (
    token_hash BINARY(32) PRIMARY KEY,
    user_id INT NOT NULL,
    session_version INT UNSIGNED NOT NULL,
    expires_at DATETIME NOT NULL,
    INDEX idx_refresh_expiry (expires_at),
    FOREIGN KEY (user_id) REFERENCES user_login(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- User details table
-- Stores comprehensive profile information
CREATE TABLE IF NOT EXISTS user_details (
    user_id INT PRIMARY KEY,
    name VARCHAR(255),
    age INT,
    role ENUM('freelancer', 'company', 'admin') DEFAULT NULL,
    company_name VARCHAR(255),
    location VARCHAR(255),
    companies JSON, -- Stores array of companies for freelancers
    details_completed TINYINT(1) DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    
    -- Foreign key relationship
    FOREIGN KEY (user_id) REFERENCES user_login(id) ON DELETE CASCADE,
    
    -- Indexes for performance
    INDEX idx_role (role),
    INDEX idx_company_name (company_name),
    INDEX idx_location (location),
    INDEX idx_details_completed (details_completed)
);

-- Freelancer specific details table
-- Extended information for freelancer profiles
CREATE TABLE IF NOT EXISTS freelancer_details (
    user_id INT PRIMARY KEY,
    name VARCHAR(255),
    skills_json JSON, -- Stores array of skills
    experience TEXT,
    portfolio_url VARCHAR(500),
    hourly_rate DECIMAL(10,2),
    availability_status ENUM('available', 'busy', 'unavailable') DEFAULT 'available',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    
    -- Foreign key relationship
    FOREIGN KEY (user_id) REFERENCES user_login(id) ON DELETE CASCADE,
    
    -- Indexes for performance
    INDEX idx_availability (availability_status),
    INDEX idx_hourly_rate (hourly_rate)
);

-- =====================================================
-- JOB MANAGEMENT TABLES
-- =====================================================

-- Job postings table
-- Core table for all job listings
CREATE TABLE IF NOT EXISTS jobs (
    id INT AUTO_INCREMENT PRIMARY KEY,
    title VARCHAR(255) NOT NULL,
    description TEXT NOT NULL,
    location VARCHAR(255) NOT NULL,
    company_id INT NOT NULL,
    company_name VARCHAR(255),
    CONSTRAINT fk_jobs_owner FOREIGN KEY (company_id) REFERENCES user_login(id) ON DELETE CASCADE,
    job_type ENUM('full-time', 'part-time', 'contract', 'freelance', 'internship') DEFAULT 'full-time',
    salary_range VARCHAR(100),
    experience_level ENUM('entry', 'mid', 'senior', 'executive') DEFAULT 'mid',
    remote_work TINYINT(1) DEFAULT 0,
    status ENUM('active', 'closed', 'draft') DEFAULT 'active',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    
    -- Indexes for performance
    INDEX idx_company_id (company_id),
    INDEX idx_location (location),
    INDEX idx_job_type (job_type),
    INDEX idx_experience_level (experience_level),
    INDEX idx_status (status),
    INDEX idx_created_at (created_at),
    
    -- Full-text search index
    FULLTEXT idx_job_search (title, description)
);

-- Job applications table
-- Tracks all job applications
CREATE TABLE IF NOT EXISTS job_applications (
    id INT AUTO_INCREMENT PRIMARY KEY,
    job_id INT NOT NULL,
    user_email VARCHAR(255) NOT NULL, -- Applicant email
    cover_letter TEXT,
    resume_url VARCHAR(500),
    expected_salary DECIMAL(10,2),
    availability_date DATE,
    status ENUM('pending', 'reviewing', 'accepted', 'rejected', 'withdrawn') DEFAULT 'pending',
    applied_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    
    -- Foreign key relationships
    CONSTRAINT fk_job_applications_user_email FOREIGN KEY (user_email) REFERENCES user_login(user_email) ON DELETE CASCADE,
    FOREIGN KEY (job_id) REFERENCES jobs(id) ON DELETE CASCADE,
    
    -- Indexes for performance
    INDEX idx_job_id (job_id),
    INDEX idx_user_email (user_email),
    INDEX idx_status (status),
    INDEX idx_applied_at (applied_at),
    
    -- Unique constraint to prevent duplicate applications
    UNIQUE KEY unique_application (job_id, user_email)
);

-- =====================================================
-- COMPANY MANAGEMENT TABLES
-- =====================================================

-- Company profiles table
-- Detailed information about companies
CREATE TABLE IF NOT EXISTS companies (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT UNIQUE,
    company_name VARCHAR(255) NOT NULL,
    industry VARCHAR(100),
    company_size ENUM('1-10', '11-50', '51-200', '201-500', '500+'),
    website VARCHAR(500),
    description TEXT,
    logo_url VARCHAR(500),
    headquarters VARCHAR(255),
    founded_year INT,
    company_type ENUM('startup', 'sme', 'enterprise', 'agency') DEFAULT 'sme',
    verification_status ENUM('pending', 'verified', 'rejected') DEFAULT 'pending',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    
    -- Foreign key relationship
    FOREIGN KEY (user_id) REFERENCES user_login(id) ON DELETE CASCADE,
    
    -- Indexes for performance
    INDEX idx_company_name (company_name),
    INDEX idx_industry (industry),
    INDEX idx_verification_status (verification_status),
    INDEX idx_company_type (company_type)
);

-- =====================================================
-- ADDITIONAL FEATURE TABLES
-- =====================================================

-- Saved jobs table
-- Users can save jobs for later
CREATE TABLE IF NOT EXISTS saved_jobs (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_email VARCHAR(255) NOT NULL,
    job_id INT NOT NULL,
    saved_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    
    -- Foreign key relationship
    CONSTRAINT fk_saved_jobs_user_email FOREIGN KEY (user_email) REFERENCES user_login(user_email) ON DELETE CASCADE,
    FOREIGN KEY (job_id) REFERENCES jobs(id) ON DELETE CASCADE,
    
    -- Indexes for performance
    INDEX idx_user_email (user_email),
    INDEX idx_job_id (job_id),
    
    -- Unique constraint to prevent duplicate saves
    UNIQUE KEY unique_save (user_email, job_id)
);

-- Messages table
-- In-app messaging between users and companies
CREATE TABLE IF NOT EXISTS messages (
    id INT AUTO_INCREMENT PRIMARY KEY,
    sender_email VARCHAR(255) NOT NULL,
    receiver_email VARCHAR(255) NOT NULL,
    job_id INT,
    subject VARCHAR(255),
    message TEXT NOT NULL,
    message_type ENUM('inquiry', 'application_followup', 'offer', 'general') DEFAULT 'general',
    is_read TINYINT(1) DEFAULT 0,
    sent_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    
    -- Foreign key relationship
    CONSTRAINT fk_messages_sender_email FOREIGN KEY (sender_email) REFERENCES user_login(user_email) ON DELETE CASCADE,
    CONSTRAINT fk_messages_receiver_email FOREIGN KEY (receiver_email) REFERENCES user_login(user_email) ON DELETE CASCADE,
    FOREIGN KEY (job_id) REFERENCES jobs(id) ON DELETE SET NULL,
    
    -- Indexes for performance
    INDEX idx_sender (sender_email),
    INDEX idx_receiver (receiver_email),
    INDEX idx_job_id (job_id),
    INDEX idx_is_read (is_read),
    INDEX idx_sent_at (sent_at)
);

-- Notifications table
-- User notifications system
CREATE TABLE IF NOT EXISTS notifications (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_email VARCHAR(255) NOT NULL,
    title VARCHAR(255) NOT NULL,
    message TEXT NOT NULL,
    notification_type ENUM('application_update', 'message', 'job_recommendation', 'system') DEFAULT 'system',
    related_id INT, -- Can be job_id, application_id, etc.
    is_read TINYINT(1) DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    
    -- Indexes for performance
    CONSTRAINT fk_notifications_user_email FOREIGN KEY (user_email) REFERENCES user_login(user_email) ON DELETE CASCADE,
    INDEX idx_user_email (user_email),
    INDEX idx_notification_type (notification_type),
    INDEX idx_is_read (is_read),
    INDEX idx_created_at (created_at)
);

-- =====================================================
-- VIEWS FOR COMMON QUERIES
-- =====================================================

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
  like_count INT NOT NULL DEFAULT 0, comment_count INT NOT NULL DEFAULT 0, repost_count INT NOT NULL DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP, updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FULLTEXT INDEX idx_content(content), INDEX (created_at,id), INDEX (user_id,created_at,id),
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
  id INT PRIMARY KEY AUTO_INCREMENT, post_id INT NOT NULL, user_id INT NOT NULL, parent_comment_id INT, like_count INT NOT NULL DEFAULT 0,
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
        ADD INDEX idx_notif_unread(user_id,is_read,created_at), ADD INDEX idx_notif_timeline(user_id,created_at,id),
        MODIFY notification_type ENUM('application_update','message','job_recommendation','system','like','comment','connection','endorsement') NOT NULL DEFAULT 'system';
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

-- View for active jobs with company details
CREATE OR REPLACE VIEW active_jobs_with_company AS
SELECT 
    j.id,
    j.title,
    j.description,
    j.location,
    j.company_name,
    j.job_type,
    j.salary_range,
    j.experience_level,
    j.remote_work,
    (SELECT COUNT(*) FROM job_applications a WHERE a.job_id = j.id AND a.status <> 'withdrawn') AS application_count,
    j.created_at,
    c.industry,
    c.company_size,
    c.company_type
FROM jobs j
LEFT JOIN companies c ON j.company_id = c.user_id
WHERE j.status = 'active'
ORDER BY j.created_at DESC;

-- View for user applications with job details
CREATE OR REPLACE VIEW user_applications_detail AS
SELECT 
    ja.id as application_id,
    ja.user_email,
    ja.job_id,
    ja.status as application_status,
    ja.applied_at,
    j.title as job_title,
    j.company_name,
    j.location,
    j.salary_range,
    j.job_type
FROM job_applications ja
JOIN jobs j ON ja.job_id = j.id
ORDER BY ja.applied_at DESC;

-- =====================================================
-- SAMPLE DATA (Optional - for development)
-- =====================================================

-- Insert sample admin user (password: admin123)
-- Note: Remove this in production!
INSERT IGNORE INTO user_login (id, user_email, password) VALUES 
(1, 'admin@workaholic.com', '$2a$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi');

INSERT IGNORE INTO user_details (user_id, name, role, details_completed) VALUES 
(1, 'System Administrator', 'admin', 1);

-- =====================================================
-- PERFORMANCE OPTIMIZATION
-- =====================================================

-- Create composite indexes for common queries
CREATE INDEX idx_jobs_location_type ON jobs(location, job_type, status);
CREATE INDEX idx_applications_status_date ON job_applications(status, applied_at);
CREATE INDEX idx_messages_unread ON messages(receiver_email, is_read, sent_at);

-- =====================================================
-- SETUP COMPLETE
-- =====================================================

-- Display setup completion message
SELECT 'Workaholic Database Setup Complete!' as message;
SELECT 'Total tables created:' as info, COUNT(*) as count FROM information_schema.tables WHERE table_schema = 'workaholic';

-- Show created tables
SELECT TABLE_NAME as 'Created Tables:', TABLE_COMMENT as 'Description'
FROM information_schema.tables 
WHERE table_schema = 'workaholic' 
ORDER BY TABLE_NAME;

DROP TRIGGER IF EXISTS increment_repost_count;
CREATE TRIGGER increment_repost_count AFTER INSERT ON reposts FOR EACH ROW
  UPDATE posts SET repost_count=repost_count+1 WHERE id=NEW.post_id;
DROP TRIGGER IF EXISTS decrement_repost_count;
CREATE TRIGGER decrement_repost_count AFTER DELETE ON reposts FOR EACH ROW
  UPDATE posts SET repost_count=GREATEST(repost_count-1,0) WHERE id=OLD.post_id;
