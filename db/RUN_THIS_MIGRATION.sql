-- ============================================
-- ATTENDANCE LOCATION MIGRATION
-- ============================================
-- Run this SQL in MySQL Workbench to fix the attendance system
-- Copy and paste the entire content below into MySQL Workbench and execute
-- ============================================

-- Add location tracking columns to attendance table
ALTER TABLE attendance 
ADD COLUMN IF NOT EXISTS clock_in_location VARCHAR(255) NULL AFTER timestamp,
ADD COLUMN IF NOT EXISTS clock_out_location VARCHAR(255) NULL AFTER clock_in_location,
ADD COLUMN IF NOT EXISTS latitude DECIMAL(10, 8) NULL AFTER clock_out_location,
ADD COLUMN IF NOT EXISTS longitude DECIMAL(11, 8) NULL AFTER latitude,
ADD COLUMN IF NOT EXISTS total_working_hours DECIMAL(5, 2) NULL AFTER total_worked_minutes;

-- Note: If you get an error about "IF NOT EXISTS" not being supported,
-- run these commands one by one and ignore errors for columns that already exist:

-- ALTER TABLE attendance ADD COLUMN clock_in_location VARCHAR(255) NULL AFTER timestamp;
-- ALTER TABLE attendance ADD COLUMN clock_out_location VARCHAR(255) NULL AFTER clock_in_location;
-- ALTER TABLE attendance ADD COLUMN latitude DECIMAL(10, 8) NULL AFTER clock_out_location;
-- ALTER TABLE attendance ADD COLUMN longitude DECIMAL(11, 8) NULL AFTER latitude;
-- ALTER TABLE attendance ADD COLUMN total_working_hours DECIMAL(5, 2) NULL AFTER total_worked_minutes;

-- Add index for better query performance (ignore error if index already exists)
CREATE INDEX IF NOT EXISTS idx_attendance_user_date_action ON attendance(user_id, date, action);

-- Verify the columns were added
DESCRIBE attendance;






