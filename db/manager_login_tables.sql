-- =====================================================
-- DATABASE TABLES FOR MANAGER LOGIN PAGE
-- =====================================================

-- =====================================================
-- PRIMARY TABLE: users
-- =====================================================
-- This is the main table used for manager login and registration
-- Managers are stored in the same table as employees with role = 'manager' or 'admin'

CREATE TABLE IF NOT EXISTS users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  email VARCHAR(160) UNIQUE NOT NULL,
  hashed_pw VARCHAR(255) NOT NULL,
  role ENUM('user','team_lead','manager','admin') NOT NULL DEFAULT 'user',
  dept_id INT NULL,
  status VARCHAR(40) DEFAULT 'offline',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  
  -- Manager registration fields
  phone VARCHAR(20) NULL,
  designation VARCHAR(120) NULL,
  department VARCHAR(120) NULL,  -- IT, HR, SALES, FINANCE, OPERATIONS, MARKETING
  employee_id VARCHAR(50) NULL UNIQUE,
  work_type ENUM('Office','Remote','Hybrid') DEFAULT 'Office',
  shift_timing VARCHAR(100) DEFAULT '14:00 - 22:00',
  break_policy VARCHAR(40) DEFAULT 'auto',
  profile_photo MEDIUMTEXT NULL  -- Base64 encoded image
);

-- =====================================================
-- SQL QUERIES USED IN MANAGER LOGIN PAGE
-- =====================================================

-- 1. LOGIN: Check if manager exists and verify password
-- Used in: POST /auth/login
SELECT * FROM users WHERE email = ?;
-- Example: SELECT * FROM users WHERE email = 'manager@vita.com';
-- Returns: All user fields including hashed_pw for password verification

-- 2. REGISTRATION: Check if email already exists
-- Used in: POST /auth/register (before inserting)
SELECT id FROM users WHERE email = ?;
-- Example: SELECT id FROM users WHERE email = 'newmanager@vita.com';
-- Returns: Empty if email doesn't exist, or user id if it exists

-- 3. REGISTRATION: Insert new manager
-- Used in: POST /auth/register
INSERT INTO users (
  name, email, hashed_pw, role, status, phone, designation, department,
  employee_id, work_type, shift_timing, break_policy, profile_photo
) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);
-- Example values:
-- name: 'John Doe'
-- email: 'john.doe@vita.com'
-- hashed_pw: '$2b$10$...' (bcrypt hash)
-- role: 'manager'
-- status: 'offline'
-- phone: '+1234567890'
-- designation: 'Senior Manager'
-- department: 'IT'
-- employee_id: NULL or 'EMP001'
-- work_type: 'Office'
-- shift_timing: '14:00 - 22:00'
-- break_policy: 'auto'
-- profile_photo: 'data:image/jpeg;base64,...' (base64 string)

-- 4. PROFILE UPDATE: Get manager profile
-- Used in: GET /auth/profile (if implemented)
SELECT id, name, email, phone, designation, department, employee_id, 
       work_type, shift_timing, break_policy, profile_photo, role 
FROM users WHERE id = ?;

-- 5. PROFILE UPDATE: Update manager profile
-- Used in: PUT /auth/profile
UPDATE users SET 
  name = ?, 
  phone = ?, 
  designation = ?, 
  department = ?, 
  employee_id = ?, 
  work_type = ?, 
  shift_timing = ?, 
  break_policy = ?, 
  profile_photo = ? 
WHERE id = ?;

-- =====================================================
-- SECONDARY TABLE: attendance (for auto clock-in/out)
-- =====================================================
-- This table is used when AutoAttendance component automatically
-- records login/logout times when manager opens/closes the app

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

-- Auto clock-in query (when manager opens app)
INSERT INTO attendance (user_id, date, action, timestamp) 
VALUES (?, CURDATE(), 'clock-in', NOW());

-- Auto clock-out query (when manager closes app)
INSERT INTO attendance (user_id, date, action, timestamp) 
VALUES (?, CURDATE(), 'clock-out', NOW());

-- =====================================================
-- EXAMPLE QUERIES FOR MANAGER LOGIN PAGE
-- =====================================================

-- Get all managers
SELECT * FROM users WHERE role IN ('manager', 'admin');

-- Get manager by email (for login)
SELECT * FROM users WHERE email = 'manager@vita.com' AND role IN ('manager', 'admin');

-- Get manager with their department
SELECT id, name, email, phone, designation, department, profile_photo 
FROM users 
WHERE role = 'manager' AND department = 'IT';

-- Check if manager email exists (for registration validation)
SELECT COUNT(*) as exists FROM users WHERE email = 'newmanager@vita.com';

-- Get manager login history (if needed)
SELECT a.*, u.name, u.email 
FROM attendance a
JOIN users u ON a.user_id = u.id
WHERE u.role = 'manager' AND u.email = 'manager@vita.com'
ORDER BY a.timestamp DESC
LIMIT 10;

-- =====================================================
-- INDEXES FOR PERFORMANCE
-- =====================================================
CREATE INDEX idx_users_email ON users(email);
CREATE INDEX idx_users_role ON users(role);
CREATE INDEX idx_users_department ON users(department);
CREATE INDEX idx_attendance_user_date ON attendance(user_id, date);






