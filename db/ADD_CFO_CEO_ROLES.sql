-- =====================================================
-- ADD CFO AND CEO ROLES TO USERS TABLE
-- =====================================================
-- This script adds 'cfo' and 'ceo' to the role ENUM
-- Run this in MySQL Workbench after updating frontend/backend code
-- =====================================================

-- Add 'cfo' and 'ceo' to the role ENUM
ALTER TABLE users MODIFY COLUMN role ENUM('user','team_lead','teamleader','manager','cfo','ceo','admin') NOT NULL DEFAULT 'user';

-- Verify the update
SHOW COLUMNS FROM users LIKE 'role';

