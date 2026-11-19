CREATE TABLE IF NOT EXISTS password_recovery (
    user_id INT PRIMARY KEY,
    token_hash BINARY(32) UNIQUE,
    expires_at DATETIME,
    session_version INT UNSIGNED NOT NULL DEFAULT 0,
    FOREIGN KEY (user_id) REFERENCES user_login(id) ON DELETE CASCADE
) ENGINE=InnoDB;
