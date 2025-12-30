-- MySQL schema for Employee Monitoring System (baseline)
CREATE TABLE IF NOT EXISTS users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  email VARCHAR(160) UNIQUE NOT NULL,
  hashed_pw VARCHAR(255) NOT NULL,
  role ENUM('user','team_lead','manager','admin') NOT NULL DEFAULT 'user',
  dept_id INT NULL,
  status VARCHAR(40) DEFAULT 'offline',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS attendance (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  date DATE NOT NULL,
  action ENUM('clock-in','clock-out') NOT NULL,
  timestamp DATETIME NOT NULL,
  total_worked_minutes INT DEFAULT 0,
  idle_minutes INT DEFAULT 0,
  status VARCHAR(40) DEFAULT 'present',
  FOREIGN KEY (user_id) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS breaks (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  type VARCHAR(40) NOT NULL,
  start_ts DATETIME NOT NULL,
  end_ts DATETIME NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS hourly_activity (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  date DATE NOT NULL,
  hour_slot INT NOT NULL,
  description TEXT NOT NULL,
  tags JSON,
  productivity_score INT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY unique_slot (user_id, date, hour_slot),
  FOREIGN KEY (user_id) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS activity_logs (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  ts_start DATETIME NOT NULL,
  ts_end DATETIME NOT NULL,
  source_type VARCHAR(20) NOT NULL,
  app_name TEXT,
  category VARCHAR(80),
  productive_flag TINYINT(1) DEFAULT 0,
  idle_flag TINYINT(1) DEFAULT 0,
  duration_sec INT DEFAULT 0,
  INDEX idx_user_ts (user_id, ts_start),
  FOREIGN KEY (user_id) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS desk_time (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  date DATE NOT NULL,
  desk_duration_sec INT DEFAULT 0,
  idle_duration_sec INT DEFAULT 0,
  active_window_pct DECIMAL(5,2),
  FOREIGN KEY (user_id) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS projects (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  description TEXT,
  manager_id INT,
  status VARCHAR(40) DEFAULT 'active',
  start_date DATE,
  end_date DATE,
  progress_pct DECIMAL(5,2) DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (manager_id) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS tasks (
  id INT AUTO_INCREMENT PRIMARY KEY,
  title VARCHAR(255) NOT NULL,
  description TEXT,
  project_id INT,
  assignee_id INT,
  status VARCHAR(40) DEFAULT 'todo',
  priority VARCHAR(40) DEFAULT 'medium',
  due_date DATE,
  estimate_hrs DECIMAL(6,2),
  actual_hrs DECIMAL(6,2),
  created_by INT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (assignee_id) REFERENCES users(id),
  FOREIGN KEY (project_id) REFERENCES projects(id),
  FOREIGN KEY (created_by) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS manager_assignments (
  id INT AUTO_INCREMENT PRIMARY KEY,
  manager_id INT NOT NULL,
  user_id INT NOT NULL,
  scope VARCHAR(40),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (manager_id) REFERENCES users(id),
  FOREIGN KEY (user_id) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS meetings (
  id INT AUTO_INCREMENT PRIMARY KEY,
  title VARCHAR(255),
  agenda TEXT,
  organizer_id INT,
  start_ts DATETIME,
  end_ts DATETIME,
  attendees_json JSON,
  location VARCHAR(255),
  FOREIGN KEY (organizer_id) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS productivity_scores (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  date DATE NOT NULL,
  score_pct DECIMAL(5,2),
  idle_pct DECIMAL(5,2),
  focus_pct DECIMAL(5,2),
  worked_minutes INT,
  FOREIGN KEY (user_id) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS reports (
  id INT AUTO_INCREMENT PRIMARY KEY,
  type VARCHAR(40) NOT NULL,
  scope_json JSON,
  status VARCHAR(40) DEFAULT 'queued',
  file_path VARCHAR(255),
  requested_by INT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  completed_at TIMESTAMP NULL,
  FOREIGN KEY (requested_by) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS targets (
  id INT AUTO_INCREMENT PRIMARY KEY,
  scope_type VARCHAR(40),
  scope_id INT,
  metric VARCHAR(80),
  target_value DECIMAL(10,2),
  period VARCHAR(40),
  current_value DECIMAL(10,2)
);

CREATE TABLE IF NOT EXISTS alerts (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT,
  type VARCHAR(40),
  severity VARCHAR(40),
  message TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  resolved_at TIMESTAMP NULL,
  FOREIGN KEY (user_id) REFERENCES users(id)
);

