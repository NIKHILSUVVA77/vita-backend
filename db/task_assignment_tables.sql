-- =====================================================
-- MYSQL TABLES FOR TASK ASSIGNMENT FUNCTIONALITY
-- =====================================================
-- This file contains all the tables needed when the "Save Task" button is clicked
-- Run these SQL statements in MySQL Workbench or your MySQL client
-- =====================================================

-- =====================================================
-- PRIMARY TABLE: users
-- =====================================================
-- This table stores both employees and managers
-- Required for: Assigning tasks to employees (assignee_id) and tracking who created tasks (created_by)

CREATE TABLE IF NOT EXISTS users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  first_name VARCHAR(60) NULL,
  last_name VARCHAR(60) NULL,
  email VARCHAR(160) UNIQUE NOT NULL,
  hashed_pw VARCHAR(255) NOT NULL,
  role ENUM('user','team_lead','manager','admin') NOT NULL DEFAULT 'user',
  dept_id INT NULL,
  status VARCHAR(40) DEFAULT 'offline',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  
  -- Registration fields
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
CREATE INDEX IF NOT EXISTS idx_users_role ON users(role);
CREATE INDEX IF NOT EXISTS idx_users_department ON users(department);
CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
CREATE INDEX IF NOT EXISTS idx_users_first_name ON users(first_name);
CREATE INDEX IF NOT EXISTS idx_users_last_name ON users(last_name);

-- =====================================================
-- PRIMARY TABLE: tasks
-- =====================================================
-- This is the main table where tasks are stored when "Save Task" button is clicked
-- Required for: Storing all task information including assignee, status, priority, etc.

CREATE TABLE IF NOT EXISTS tasks (
  id INT AUTO_INCREMENT PRIMARY KEY,
  title VARCHAR(255) NOT NULL,
  description TEXT,
  project_id INT NULL,
  assignee_id INT NULL,              -- Employee who the task is assigned to (from users table)
  status VARCHAR(40) DEFAULT 'todo', -- Values: 'todo', 'in_progress', 'in_testing', 'review', 'deployed', 'root_cause', 'done'
  priority VARCHAR(40) DEFAULT 'medium', -- Values: 'low', 'medium', 'high'
  due_date DATE NULL,
  estimate_hrs DECIMAL(6,2) NULL,
  actual_hrs DECIMAL(6,2) NULL,
  created_by INT NULL,               -- Manager/admin who created the task (from users table)
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  
  -- Foreign Keys
  FOREIGN KEY (assignee_id) REFERENCES users(id) ON DELETE SET NULL,
  FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE SET NULL,
  FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL
);

-- Indexes for better query performance
CREATE INDEX IF NOT EXISTS idx_tasks_assignee_id ON tasks(assignee_id);
CREATE INDEX IF NOT EXISTS idx_tasks_created_by ON tasks(created_by);
CREATE INDEX IF NOT EXISTS idx_tasks_status ON tasks(status);
CREATE INDEX IF NOT EXISTS idx_tasks_priority ON tasks(priority);
CREATE INDEX IF NOT EXISTS idx_tasks_due_date ON tasks(due_date);
CREATE INDEX IF NOT EXISTS idx_tasks_project_id ON tasks(project_id);

-- =====================================================
-- OPTIONAL TABLE: projects
-- =====================================================
-- This table is optional but can be used to group tasks under projects
-- Required only if you want to associate tasks with projects

CREATE TABLE IF NOT EXISTS projects (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  description TEXT,
  manager_id INT NULL,
  status VARCHAR(40) DEFAULT 'active',
  start_date DATE NULL,
  end_date DATE NULL,
  progress_pct DECIMAL(5,2) DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (manager_id) REFERENCES users(id) ON DELETE SET NULL
);

-- =====================================================
-- EXAMPLE QUERIES
-- =====================================================

-- 1. When "Save Task" button is clicked, this INSERT query is executed:
-- INSERT INTO tasks (title, description, project_id, assignee_id, status, priority, due_date, created_by) 
-- VALUES (?, ?, ?, ?, ?, ?, ?, ?);

-- Example:
-- INSERT INTO tasks (title, description, assignee_id, status, priority, due_date, created_by) 
-- VALUES (
--   'Fix login bug',
--   'User cannot login with email',
--   5,  -- assignee_id (employee ID)
--   'todo',
--   'high',
--   '2024-12-31',
--   2   -- created_by (manager ID)
-- );

-- 2. Get all tasks assigned to a specific employee:
-- SELECT * FROM tasks WHERE assignee_id = ?;

-- 3. Get all tasks created by a manager:
-- SELECT * FROM tasks WHERE created_by = ?;

-- 4. Get all tasks with employee and creator names (JOIN query):
-- SELECT 
--   t.*,
--   u.name as assignee_name,
--   creator.name as creator_name
-- FROM tasks t
-- LEFT JOIN users u ON t.assignee_id = u.id
-- LEFT JOIN users creator ON t.created_by = creator.id
-- WHERE t.assignee_id = ?;

-- 5. Get all employees (for dropdown):
-- SELECT id, name, first_name, last_name, email, employee_id, designation, department 
-- FROM users 
-- WHERE role = 'user' 
-- ORDER BY name ASC;

-- =====================================================
-- NOTES
-- =====================================================
-- 1. The 'users' table must exist before creating the 'tasks' table
-- 2. The 'projects' table is optional - set project_id to NULL if not using projects
-- 3. When a task is saved:
--    - assignee_id: ID of the employee from users table (role = 'user')
--    - created_by: ID of the manager/admin from users table (role = 'manager' or 'admin')
--    - status: Defaults to 'todo' when task is created
--    - priority: Can be 'low', 'medium', or 'high'
-- 4. Foreign keys ensure data integrity:
--    - assignee_id must exist in users table
--    - created_by must exist in users table
--    - project_id must exist in projects table (if provided)

