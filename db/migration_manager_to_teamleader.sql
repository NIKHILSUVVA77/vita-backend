-- =====================================================
-- MIGRATION: Change 'manager' role to 'teamleader' in database
-- =====================================================
-- This migration script changes all references from 'manager' to 'teamleader'
-- 
-- IMPORTANT: 
-- 1. Backup your database before running this migration
-- 2. Review all changes carefully
-- 3. Test in a development environment first
-- 4. Update backend code to use 'teamleader' instead of 'manager'
-- =====================================================

-- Step 1: Update the ENUM definition in users table
-- First, we need to modify the ENUM to add 'teamleader' and remove 'manager'
-- Note: MySQL doesn't support direct ENUM modification, so we need to:
--   1. Add 'teamleader' to the ENUM
--   2. Update all existing 'manager' records to 'teamleader'
--   3. Optionally remove 'manager' from ENUM (requires table recreation)

-- Step 1a: Add 'teamleader' to the ENUM (if not already present)
-- Check current ENUM values first:
-- SHOW COLUMNS FROM users LIKE 'role';

-- Modify the ENUM to include 'teamleader'
ALTER TABLE users MODIFY COLUMN role ENUM('user','team_lead','teamleader','manager','admin') NOT NULL DEFAULT 'user';

-- Step 2: Update all existing users with role='manager' to role='teamleader'
UPDATE users SET role = 'teamleader' WHERE role = 'manager';

-- Step 3: Verify the update
-- SELECT COUNT(*) as teamleader_count FROM users WHERE role = 'teamleader';
-- SELECT COUNT(*) as manager_count FROM users WHERE role = 'manager'; -- Should be 0

-- =====================================================
-- OPTIONAL: Remove 'manager' from ENUM (requires careful handling)
-- =====================================================
-- WARNING: This step is optional and more complex. Only do this if you're sure
-- no other systems depend on the 'manager' role value.
--
-- To remove 'manager' from ENUM, you would need to:
-- 1. Create a new table with the updated ENUM
-- 2. Copy all data
-- 3. Drop old table and rename new one
-- 4. Recreate indexes and foreign keys
--
-- For now, we'll leave 'manager' in the ENUM but unused.

-- =====================================================
-- Step 4: Update any stored procedures or views (if any)
-- =====================================================
-- Check for any views or stored procedures that reference 'manager':
-- SHOW FULL TABLES WHERE Table_type = 'VIEW';
-- SHOW PROCEDURE STATUS;

-- =====================================================
-- Step 5: Update table/column names (OPTIONAL - More complex)
-- =====================================================
-- If you also want to rename tables/columns from 'manager' to 'teamleader':
-- 
-- Option A: Rename manager_assignments table
-- RENAME TABLE manager_assignments TO teamleader_assignments;
-- 
-- Option B: Rename manager_id columns (requires multiple ALTER statements)
-- ALTER TABLE projects CHANGE manager_id teamleader_id INT;
-- ALTER TABLE manager_assignments CHANGE manager_id teamleader_id INT;
-- ALTER TABLE tasks CHANGE manager_id teamleader_id INT NULL;
--
-- Note: If you rename columns, you'll also need to:
-- 1. Update foreign key constraints
-- 2. Update all backend code that references these columns
-- 3. Update any indexes

-- =====================================================
-- VERIFICATION QUERIES
-- =====================================================

-- Check all users with teamleader role
-- SELECT id, name, email, role FROM users WHERE role = 'teamleader';

-- Check if any users still have 'manager' role (should be 0)
-- SELECT COUNT(*) FROM users WHERE role = 'manager';

-- Check manager_assignments table (if not renamed)
-- SELECT * FROM manager_assignments;

-- Check projects with manager_id (if not renamed)
-- SELECT p.*, u.name as teamleader_name 
-- FROM projects p 
-- LEFT JOIN users u ON p.manager_id = u.id 
-- WHERE u.role = 'teamleader';

