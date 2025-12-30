# Database Setup Instructions

## Quick Setup (Recommended)

**Run this ONE file in MySQL Workbench:**
- `COMPLETE_DATABASE_SETUP.sql`

This file includes everything you need and will:
- Create all required tables
- Add all necessary columns
- Skip columns that already exist (safe to run multiple times)

---

## Manual Setup (If you prefer step-by-step)

If you want to run files individually, follow this order:

### Step 1: Base Tables
Run: `schema.sql` or `task_assignment_tables.sql`
- Creates all base tables (users, attendance, tasks, projects, etc.)

### Step 2: User Table Migrations
Run these in order:
1. `migration_add_first_last_name.sql` - Adds first_name and last_name
2. `add_employee_registration_fields.sql` - Adds phone, designation, department, employee_id, work_type, shift_timing, break_policy
3. `migration_add_profile_photo.sql` - Adds profile_photo (TEXT)
4. `migration_profile_photo_mediumtext.sql` - Converts profile_photo to MEDIUMTEXT

### Step 3: Attendance Location Migration
Run: `migration_attendance_location.sql` or `QUICK_FIX.sql`
- Adds clock_in_location, clock_out_location, latitude, longitude, total_working_hours

---

## How to Run in MySQL Workbench

1. Open MySQL Workbench
2. Connect to your database
3. Select your database: `USE employee_monitoring;` (or your database name)
4. Open the SQL file (`COMPLETE_DATABASE_SETUP.sql`)
5. Copy all content and paste into MySQL Workbench
6. Click Execute (or press Ctrl+Shift+Enter)
7. Wait for completion - you should see "All tables and columns have been created/updated"

---

## Verify Setup

After running, verify with these queries:

```sql
-- Check all tables exist
SHOW TABLES;

-- Check users table has all columns
DESCRIBE users;
-- Should show: first_name, last_name, phone, designation, department, employee_id, work_type, shift_timing, break_policy, profile_photo

-- Check attendance table has location columns
DESCRIBE attendance;
-- Should show: clock_in_location, clock_out_location, latitude, longitude, total_working_hours

-- Check tasks table exists
DESCRIBE tasks;
```

---

## Troubleshooting

### Error: "Table already exists"
- This is OK! The script uses `CREATE TABLE IF NOT EXISTS` so it's safe.

### Error: "Duplicate column name"
- This means the column already exists. The script should handle this, but if you see this error, you can ignore it.

### Error: "Unknown column"
- This means a migration wasn't run. Run `COMPLETE_DATABASE_SETUP.sql` to fix it.

---

## Files Summary

| File | Purpose | When to Run |
|------|---------|-------------|
| `COMPLETE_DATABASE_SETUP.sql` | **Everything in one file** | **Run this first!** |
| `schema.sql` | Base tables | Only if not using COMPLETE file |
| `task_assignment_tables.sql` | Tasks and users tables | Only if not using COMPLETE file |
| `migration_add_first_last_name.sql` | Adds first_name, last_name | Included in COMPLETE file |
| `add_employee_registration_fields.sql` | Adds registration fields | Included in COMPLETE file |
| `migration_add_profile_photo.sql` | Adds profile_photo | Included in COMPLETE file |
| `migration_profile_photo_mediumtext.sql` | Converts to MEDIUMTEXT | Included in COMPLETE file |
| `migration_attendance_location.sql` | Adds location tracking | Included in COMPLETE file |
| `QUICK_FIX.sql` | Quick fix for attendance | Included in COMPLETE file |

---

## Recommended Approach

**Just run `COMPLETE_DATABASE_SETUP.sql` - it has everything!**

This is the safest and easiest way to set up your database.






