# Attendance Location Migration Instructions

The attendance system requires additional database columns to track location and working hours. Follow these steps to apply the migration:

## Option 1: Run SQL Directly in MySQL Workbench

1. Open MySQL Workbench
2. Connect to your database
3. Run the following SQL commands:

```sql
ALTER TABLE attendance 
ADD COLUMN clock_in_location VARCHAR(255) NULL AFTER timestamp,
ADD COLUMN clock_out_location VARCHAR(255) NULL AFTER clock_in_location,
ADD COLUMN latitude DECIMAL(10, 8) NULL AFTER clock_out_location,
ADD COLUMN longitude DECIMAL(11, 8) NULL AFTER latitude,
ADD COLUMN total_working_hours DECIMAL(5, 2) NULL AFTER total_worked_minutes;

CREATE INDEX idx_attendance_user_date_action ON attendance(user_id, date, action);
```

## Option 2: Use the Migration Script

1. Navigate to the backend directory:
   ```bash
   cd backend
   ```

2. Make sure your `.env` file has the correct database credentials:
   ```
   DB_HOST=localhost
   DB_USER=root
   DB_PASSWORD=your_password
   DB_NAME=employee_monitoring
   ```

3. Run the migration script:
   ```bash
   node db/run_migration_attendance.js
   ```

## Option 3: Run SQL File Directly

If you have MySQL command line access:

```bash
mysql -u root -p employee_monitoring < db/migration_attendance_location.sql
```

## Verify Migration

After running the migration, verify the columns were added:

```sql
DESCRIBE attendance;
```

You should see these new columns:
- `clock_in_location`
- `clock_out_location`
- `latitude`
- `longitude`
- `total_working_hours`

## Troubleshooting

If you get an error that columns already exist, that's okay - the migration may have been partially applied. The system will work correctly once all columns are present.






