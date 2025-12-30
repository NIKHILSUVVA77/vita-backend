-- =====================================================
-- COPY AND PASTE THIS INTO MYSQL WORKBENCH
-- =====================================================
-- Step 1: Check current ENUM values (optional - for verification)
SHOW COLUMNS FROM users LIKE 'role';

-- Step 2: Add 'teamleader' to the ENUM
ALTER TABLE users MODIFY COLUMN role ENUM('user','team_lead','teamleader','manager','admin') NOT NULL DEFAULT 'user';

-- Step 3: Update all existing 'manager' records to 'teamleader'
UPDATE users SET role = 'teamleader' WHERE role = 'manager';

-- Step 4: Verify the update
SELECT COUNT(*) as teamleader_count FROM users WHERE role = 'teamleader';
SELECT COUNT(*) as manager_count FROM users WHERE role = 'manager'; -- Should be 0

-- Step 5: View all teamleader users (optional - to verify)
SELECT id, name, email, role FROM users WHERE role = 'teamleader';

