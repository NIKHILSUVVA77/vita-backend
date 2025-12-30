# Migration Guide: Changing 'manager' to 'teamleader' in Database

This guide explains all the changes needed to migrate from 'manager' to 'teamleader' in your database.

## Overview

The migration involves:
1. **Database Schema Changes**: Update ENUM values and existing records
2. **Backend Code Changes**: Update all role checks and references
3. **Optional Table/Column Renames**: Rename tables and columns (if desired)

---

## Part 1: Database Schema Changes

### 1.1 Update Users Table ENUM

**Current State:**
```sql
role ENUM('user','team_lead','manager','admin')
```

**Action Required:**
1. Add 'teamleader' to the ENUM
2. Update all existing 'manager' records to 'teamleader'
3. (Optional) Remove 'manager' from ENUM

**SQL Script:**
```sql
-- Add 'teamleader' to ENUM
ALTER TABLE users MODIFY COLUMN role ENUM('user','team_lead','teamleader','manager','admin') NOT NULL DEFAULT 'user';

-- Update all existing records
UPDATE users SET role = 'teamleader' WHERE role = 'manager';

-- Verify
SELECT COUNT(*) as teamleader_count FROM users WHERE role = 'teamleader';
SELECT COUNT(*) as manager_count FROM users WHERE role = 'manager'; -- Should be 0
```

### 1.2 Tables with 'manager' References

The following tables have columns or names referencing 'manager':

1. **`manager_assignments`** table
   - Table name: `manager_assignments`
   - Column: `manager_id`
   - **Action**: Optionally rename to `teamleader_assignments` and `teamleader_id`

2. **`projects`** table
   - Column: `manager_id`
   - **Action**: Optionally rename to `teamleader_id`

3. **`tasks`** table (if exists)
   - Column: `manager_id` (if present)
   - **Action**: Optionally rename to `teamleader_id`

### 1.3 Optional: Rename Tables and Columns

If you want to rename tables/columns (more complex):

```sql
-- Rename manager_assignments table
RENAME TABLE manager_assignments TO teamleader_assignments;

-- Rename manager_id columns
ALTER TABLE projects CHANGE manager_id teamleader_id INT;
ALTER TABLE teamleader_assignments CHANGE manager_id teamleader_id INT;

-- Update foreign key constraints (drop and recreate)
ALTER TABLE projects DROP FOREIGN KEY projects_ibfk_1;
ALTER TABLE projects ADD CONSTRAINT projects_teamleader_fk 
    FOREIGN KEY (teamleader_id) REFERENCES users(id);

ALTER TABLE teamleader_assignments DROP FOREIGN KEY manager_assignments_ibfk_1;
ALTER TABLE teamleader_assignments ADD CONSTRAINT teamleader_assignments_teamleader_fk 
    FOREIGN KEY (teamleader_id) REFERENCES users(id);
```

**⚠️ Warning**: Renaming tables/columns requires updating all backend code that references them.

---

## Part 2: Backend Code Changes

### 2.1 Files That Need Updates

Update all backend files that check for `role === 'manager'` or `role = 'manager'`:

#### **Authentication & Authorization**
- `backend/src/routes/auth.js`
  - Line 284-286: Change `expectedRole === 'manager'` to `expectedRole === 'teamleader'`
  - Line 285: Change `user.role !== 'manager'` to `user.role !== 'teamleader'`

#### **Route Protection**
- `backend/src/middleware/requireAuth.js` (if exists)
  - Update role checks from `['manager', 'admin']` to `['teamleader', 'admin']`

#### **All Route Files**
Search and replace in these files:
- `backend/src/routes/attendance.js`
- `backend/src/routes/dashboard.js`
- `backend/src/routes/expenditures.js`
- `backend/src/routes/holidays.js`
- `backend/src/routes/leaves.js`
- `backend/src/routes/dailyReports.js`
- `backend/src/routes/tasks.js`
- `backend/src/routes/projects.js`
- `backend/src/routes/reports.js`
- `backend/src/routes/settings.js`

**Find and Replace:**
```javascript
// OLD
requireAuth(['manager', 'admin'])
req.user.role === 'manager'
req.user.role !== 'manager'
user.role === 'manager'
role === 'manager'

// NEW
requireAuth(['teamleader', 'admin'])
req.user.role === 'teamleader'
req.user.role !== 'teamleader'
user.role === 'teamleader'
role === 'teamleader'
```

#### **API Endpoints**
- `backend/src/routes/dashboard.js`
  - Line 6: `/manager/overview` → `/teamleader/overview` (already done in frontend)

#### **Validators**
- `backend/src/utils/validators.js`
  - Update role enum validation

### 2.2 SQL Query Updates

Search for SQL queries containing `'manager'`:

```sql
-- OLD
WHERE role = 'manager'
WHERE role IN ('manager', 'admin')
WHERE role != 'manager'

-- NEW
WHERE role = 'teamleader'
WHERE role IN ('teamleader', 'admin')
WHERE role != 'teamleader'
```

---

## Part 3: Migration Steps

### Step-by-Step Process

1. **Backup Database**
   ```bash
   mysqldump -u username -p database_name > backup_before_migration.sql
   ```

2. **Run Database Migration**
   ```sql
   -- Execute migration_manager_to_teamleader.sql
   source backend/db/migration_manager_to_teamleader.sql
   ```

3. **Update Backend Code**
   - Search and replace all 'manager' role references
   - Update route protections
   - Update SQL queries

4. **Test Thoroughly**
   - Test login with teamleader accounts
   - Test all protected routes
   - Test role-based access controls
   - Verify database queries return correct data

5. **Deploy**
   - Deploy backend changes
   - Monitor for any errors
   - Verify all functionality works

---

## Part 4: Verification Checklist

After migration, verify:

- [ ] All users with 'manager' role have been updated to 'teamleader'
- [ ] No users have 'manager' role remaining
- [ ] Teamleader login works correctly
- [ ] All protected routes work for teamleaders
- [ ] Dashboard endpoints work (`/teamleader/overview`)
- [ ] Leave requests management works
- [ ] Expenditure management works
- [ ] Holiday management works
- [ ] Task assignment works
- [ ] All SQL queries return correct data

---

## Part 5: Rollback Plan

If you need to rollback:

```sql
-- Rollback: Change teamleader back to manager
UPDATE users SET role = 'manager' WHERE role = 'teamleader';

-- Restore ENUM (if you removed 'manager')
ALTER TABLE users MODIFY COLUMN role ENUM('user','team_lead','manager','admin') NOT NULL DEFAULT 'user';
```

Then revert all backend code changes.

---

## Notes

1. **Existing 'team_lead' Role**: Your database already has a 'team_lead' role. Decide if you want to:
   - Use 'teamleader' (new)
   - Use 'team_lead' (existing)
   - Merge them

2. **Table/Column Names**: Renaming `manager_assignments` and `manager_id` columns is optional but provides consistency.

3. **Backward Compatibility**: If other systems depend on 'manager' role, consider keeping it in the ENUM but unused.

4. **Testing**: Always test in development first before production deployment.

