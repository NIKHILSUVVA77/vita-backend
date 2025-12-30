-- ============================================
-- QUICK FIX: Run this in MySQL Workbench
-- ============================================
-- Copy and paste ALL of this into MySQL Workbench and execute
-- If you get errors about columns already existing, that's okay - just continue
-- ============================================

USE employee_monitoring;

-- Add clock_in_location column
ALTER TABLE attendance 
ADD COLUMN clock_in_location VARCHAR(255) NULL AFTER timestamp;

-- Add clock_out_location column  
ALTER TABLE attendance 
ADD COLUMN clock_out_location VARCHAR(255) NULL AFTER clock_in_location;

-- Add latitude column
ALTER TABLE attendance 
ADD COLUMN latitude DECIMAL(10, 8) NULL AFTER clock_out_location;

-- Add longitude column
ALTER TABLE attendance 
ADD COLUMN longitude DECIMAL(11, 8) NULL AFTER latitude;

-- Add total_working_hours column
ALTER TABLE attendance 
ADD COLUMN total_working_hours DECIMAL(5, 2) NULL AFTER total_worked_minutes;

-- Add index (ignore error if it already exists)
CREATE INDEX idx_attendance_user_date_action ON attendance(user_id, date, action);

-- Verify it worked
DESCRIBE attendance;






