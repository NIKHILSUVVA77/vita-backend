-- Migration: Add first_name and last_name columns to users table
-- This migration adds separate first_name and last_name fields
-- The existing 'name' column is kept for backward compatibility

ALTER TABLE users ADD COLUMN first_name VARCHAR(60) NULL AFTER name;
ALTER TABLE users ADD COLUMN last_name VARCHAR(60) NULL AFTER first_name;

-- Create index for better query performance
CREATE INDEX idx_users_first_name ON users(first_name);
CREATE INDEX idx_users_last_name ON users(last_name);







