-- Migration: Add location fields to attendance table
-- This migration adds clock-in and clock-out location tracking

ALTER TABLE attendance 
ADD COLUMN clock_in_location VARCHAR(255) NULL AFTER timestamp,
ADD COLUMN clock_out_location VARCHAR(255) NULL AFTER clock_in_location,
ADD COLUMN latitude DECIMAL(10, 8) NULL AFTER clock_out_location,
ADD COLUMN longitude DECIMAL(11, 8) NULL AFTER latitude,
ADD COLUMN total_working_hours DECIMAL(5, 2) NULL AFTER total_worked_minutes;

-- Add index for better query performance
CREATE INDEX idx_attendance_user_date_action ON attendance(user_id, date, action);






