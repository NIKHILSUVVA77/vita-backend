-- =====================================================
-- COPY AND PASTE THIS ENTIRE FILE INTO MYSQL WORKBENCH
-- =====================================================
-- This will fix the "Unknown column" errors immediately
-- =====================================================

USE employee_monitoring;

-- Run each line one by one if you get errors
-- (Ignore "Duplicate column name" errors - that means it already exists)

ALTER TABLE attendance ADD COLUMN clock_in_location VARCHAR(255) NULL AFTER timestamp;

ALTER TABLE attendance ADD COLUMN clock_out_location VARCHAR(255) NULL AFTER clock_in_location;

ALTER TABLE attendance ADD COLUMN latitude DECIMAL(10, 8) NULL AFTER clock_out_location;

ALTER TABLE attendance ADD COLUMN longitude DECIMAL(11, 8) NULL AFTER latitude;

ALTER TABLE attendance ADD COLUMN total_working_hours DECIMAL(5, 2) NULL AFTER total_worked_minutes;

CREATE INDEX idx_attendance_user_date_action ON attendance(user_id, date, action);

-- Check if it worked:
DESCRIBE attendance;

-- You should see these 5 new columns:
-- clock_in_location
-- clock_out_location  
-- latitude
-- longitude
-- total_working_hours

