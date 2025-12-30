-- Complete MySQL table structure for users (includes both employees and managers)
-- Managers are stored in the same table with role = 'manager' or 'admin'

CREATE TABLE IF NOT EXISTS users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  email VARCHAR(160) UNIQUE NOT NULL,
  hashed_pw VARCHAR(255) NOT NULL,
  role ENUM('user','team_lead','manager','admin') NOT NULL DEFAULT 'user',
  dept_id INT NULL,
  status VARCHAR(40) DEFAULT 'offline',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  
  -- Registration fields (added via migrations)
  phone VARCHAR(20) NULL,
  designation VARCHAR(120) NULL,
  department VARCHAR(120) NULL,
  employee_id VARCHAR(50) NULL UNIQUE,
  work_type ENUM('Office','Remote','Hybrid') DEFAULT 'Office',
  shift_timing VARCHAR(100) DEFAULT '14:00 - 22:00',
  break_policy VARCHAR(40) DEFAULT 'auto',
  profile_photo MEDIUMTEXT NULL
);

-- Indexes for better query performance
CREATE INDEX idx_users_role ON users(role);
CREATE INDEX idx_users_department ON users(department);
CREATE INDEX idx_users_email ON users(email);

-- Example: Query to get all managers
-- SELECT * FROM users WHERE role IN ('manager', 'admin');

-- Example: Query to get manager with specific department
-- SELECT * FROM users WHERE role = 'manager' AND department = 'IT';

-- Related table: manager_assignments (links managers to employees they manage)
CREATE TABLE IF NOT EXISTS manager_assignments (
  id INT AUTO_INCREMENT PRIMARY KEY,
  manager_id INT NOT NULL,
  user_id INT NOT NULL,
  scope VARCHAR(40),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (manager_id) REFERENCES users(id),
  FOREIGN KEY (user_id) REFERENCES users(id),
  UNIQUE KEY unique_manager_user (manager_id, user_id)
);

-- Related table: projects (managers can be assigned to projects)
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






