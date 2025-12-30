-- =====================================================
-- QUICK FIX: Add Missing Attendance Columns
-- =====================================================
-- Copy and paste this ENTIRE file into MySQL Workbench and execute
-- This will add the missing columns to fix the errors
-- =====================================================

USE employee_monitoring;

-- Add clock_in_location column (ignore error if already exists)
ALTER TABLE attendance 
ADD COLUMN clock_in_location VARCHAR(255) NULL AFTER timestamp;

-- Add clock_out_location column (ignore error if already exists)
ALTER TABLE attendance 
ADD COLUMN clock_out_location VARCHAR(255) NULL AFTER clock_in_location;

-- Add latitude column (ignore error if already exists)
ALTER TABLE attendance 
ADD COLUMN latitude DECIMAL(10, 8) NULL AFTER clock_out_location;

-- Add longitude column (ignore error if already exists)
ALTER TABLE attendance 
ADD COLUMN longitude DECIMAL(11, 8) NULL AFTER latitude;

-- Add total_working_hours column (ignore error if already exists)
ALTER TABLE attendance 
ADD COLUMN total_working_hours DECIMAL(5, 2) NULL AFTER total_worked_minutes;

-- Add index (ignore error if already exists)
CREATE INDEX idx_attendance_user_date_action ON attendance(user_id, date, action);

-- Verify the columns were added
DESCRIBE attendance;

-- =====================================================
-- DONE! The columns should now be added.
-- If you see "Duplicate column name" errors, that's OK - 
-- it means the columns already exist.
-- =====================================================






