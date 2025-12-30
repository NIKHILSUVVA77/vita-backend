-- Migration: Add employee registration fields to users table
ALTER TABLE users ADD COLUMN phone VARCHAR(20) NULL AFTER email;
ALTER TABLE users ADD COLUMN designation VARCHAR(120) NULL AFTER phone;
ALTER TABLE users ADD COLUMN department VARCHAR(120) NULL AFTER designation;
ALTER TABLE users ADD COLUMN employee_id VARCHAR(50) NULL UNIQUE AFTER department;
ALTER TABLE users ADD COLUMN work_type VARCHAR(40) DEFAULT 'Office' AFTER employee_id;
ALTER TABLE users ADD COLUMN shift_timing VARCHAR(100) DEFAULT '14:00 - 22:00' AFTER work_type;
ALTER TABLE users ADD COLUMN break_policy VARCHAR(40) DEFAULT 'auto' AFTER shift_timing;
