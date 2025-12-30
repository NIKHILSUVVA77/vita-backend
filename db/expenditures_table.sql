-- Expenditures table for Employee Monitoring System
CREATE TABLE IF NOT EXISTS expenditures (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  expense_date DATE NOT NULL,
  description TEXT NOT NULL,
  price DECIMAL(10, 2) NOT NULL,
  status ENUM('pending', 'cleared') DEFAULT 'pending',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  cleared_at TIMESTAMP NULL,
  cleared_by INT NULL,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (cleared_by) REFERENCES users(id) ON DELETE SET NULL,
  INDEX idx_expenditures_user_id (user_id),
  INDEX idx_expenditures_status (status),
  INDEX idx_expenditures_date (expense_date)
);

