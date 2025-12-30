-- Daily Reports table for employee work submissions
CREATE TABLE IF NOT EXISTS daily_reports (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  report_date DATE NOT NULL,
  project_id INT,
  project_name VARCHAR(255),
  task_description TEXT NOT NULL,
  time_spent_hours DECIMAL(5,2) NOT NULL DEFAULT 0,
  time_spent_minutes INT NOT NULL DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE SET NULL,
  INDEX idx_daily_reports_user_id (user_id),
  INDEX idx_daily_reports_date (report_date),
  INDEX idx_daily_reports_project_id (project_id),
  INDEX idx_daily_reports_project_name (project_name),
  UNIQUE KEY unique_user_date_project (user_id, report_date, project_id, project_name(100))
);

