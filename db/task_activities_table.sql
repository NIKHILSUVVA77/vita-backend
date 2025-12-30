-- Task Activities table for storing status change notes/comments
CREATE TABLE IF NOT EXISTS task_activities (
  id INT AUTO_INCREMENT PRIMARY KEY,
  task_id INT NOT NULL,
  user_id INT NOT NULL,
  status VARCHAR(40) NOT NULL,
  description TEXT NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (task_id) REFERENCES tasks(id) ON DELETE CASCADE,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_task_activities_task_id (task_id),
  INDEX idx_task_activities_user_id (user_id),
  INDEX idx_task_activities_status (status),
  INDEX idx_task_activities_created_at (created_at)
);

