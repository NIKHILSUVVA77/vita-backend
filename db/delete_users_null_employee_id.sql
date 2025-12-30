-- Delete users where employee_id is NULL
-- WARNING: This will permanently delete records. Make sure to backup your data first!
-- This script handles foreign key constraints by deleting related records first.

-- Disable safe update mode for this session
SET SQL_SAFE_UPDATES = 0;

-- =====================================================
-- STEP 1: Check how many records will be affected
-- =====================================================
SELECT COUNT(*) as records_to_delete 
FROM users 
WHERE employee_id IS NULL;

-- =====================================================
-- STEP 2: View the records that will be deleted (optional - to verify before deletion)
-- =====================================================
SELECT id, name, email, role, employee_id, created_at 
FROM users 
WHERE employee_id IS NULL;

-- =====================================================
-- STEP 3: Get user IDs that will be deleted
-- =====================================================
-- Store the user IDs in a temporary variable or note them down
SELECT id FROM users WHERE employee_id IS NULL;

-- =====================================================
-- STEP 4: Delete related records from all tables that reference users
-- =====================================================
-- Note: We use JOIN syntax which is more reliable in MySQL

-- Delete attendance records
DELETE a FROM attendance a
INNER JOIN users u ON a.user_id = u.id
WHERE u.employee_id IS NULL;

-- Delete breaks records
DELETE b FROM breaks b
INNER JOIN users u ON b.user_id = u.id
WHERE u.employee_id IS NULL;

-- Delete hourly_activity records
DELETE h FROM hourly_activity h
INNER JOIN users u ON h.user_id = u.id
WHERE u.employee_id IS NULL;

-- Delete activity_logs records
DELETE al FROM activity_logs al
INNER JOIN users u ON al.user_id = u.id
WHERE u.employee_id IS NULL;

-- Delete desk_time records
DELETE dt FROM desk_time dt
INNER JOIN users u ON dt.user_id = u.id
WHERE u.employee_id IS NULL;

-- Delete productivity_scores records
DELETE ps FROM productivity_scores ps
INNER JOIN users u ON ps.user_id = u.id
WHERE u.employee_id IS NULL;

-- Delete manager_assignments where user is the employee
DELETE ma FROM manager_assignments ma
INNER JOIN users u ON ma.user_id = u.id
WHERE u.employee_id IS NULL;

-- Delete manager_assignments where user is the manager
DELETE ma FROM manager_assignments ma
INNER JOIN users u ON ma.manager_id = u.id
WHERE u.employee_id IS NULL;

-- Delete tasks assigned to these users (assignee_id)
DELETE t FROM tasks t
INNER JOIN users u ON t.assignee_id = u.id
WHERE u.employee_id IS NULL;

-- Delete tasks created by these users (created_by)
DELETE t FROM tasks t
INNER JOIN users u ON t.created_by = u.id
WHERE u.employee_id IS NULL;

-- Delete projects managed by these users
DELETE p FROM projects p
INNER JOIN users u ON p.manager_id = u.id
WHERE u.employee_id IS NULL;

-- Delete meetings organized by these users
DELETE m FROM meetings m
INNER JOIN users u ON m.organizer_id = u.id
WHERE u.employee_id IS NULL;

-- Delete reports requested by these users
DELETE r FROM reports r
INNER JOIN users u ON r.requested_by = u.id
WHERE u.employee_id IS NULL;

-- =====================================================
-- STEP 5: Now delete the users
-- =====================================================
DELETE FROM users 
WHERE employee_id IS NULL;

-- =====================================================
-- STEP 6: Verify deletion (should return 0)
-- =====================================================
SELECT COUNT(*) as remaining_null_employee_id 
FROM users 
WHERE employee_id IS NULL;

-- Re-enable safe update mode
SET SQL_SAFE_UPDATES = 1;

