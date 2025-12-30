-- Quick fix: Create holidays table
-- Run this in MySQL Workbench to create the holidays table

USE employee_monitoring;

CREATE TABLE IF NOT EXISTS holidays (
  id INT AUTO_INCREMENT PRIMARY KEY,
  holiday_date DATE NOT NULL UNIQUE,
  holiday_name VARCHAR(255) NOT NULL,
  description TEXT NULL,
  created_by INT NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  
  FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE CASCADE,
  
  INDEX idx_holiday_date (holiday_date),
  INDEX idx_created_by (created_by),
  INDEX idx_year_month (holiday_date)
);

-- Verify the table was created
SELECT 'Holidays table created successfully!' as status;
DESCRIBE holidays;

