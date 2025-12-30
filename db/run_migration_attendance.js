// Script to run the attendance location migration
// Run this with: node backend/db/run_migration_attendance.js

import mysql from 'mysql2/promise';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Database configuration - update these with your database credentials
const dbConfig = {
  host: process.env.DB_HOST || 'localhost',
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'employee_monitoring',
  multipleStatements: true
};

async function runMigration() {
  let connection;
  try {
    console.log('Connecting to database...');
    connection = await mysql.createConnection(dbConfig);
    console.log('Connected successfully!');

    // Read migration file
    const migrationPath = path.join(__dirname, 'migration_attendance_location.sql');
    const migrationSQL = fs.readFileSync(migrationPath, 'utf8');

    console.log('Running migration...');
    await connection.query(migrationSQL);
    console.log('✅ Migration completed successfully!');

    // Verify columns were added
    const [columns] = await connection.query(`
      SELECT COLUMN_NAME 
      FROM INFORMATION_SCHEMA.COLUMNS 
      WHERE TABLE_SCHEMA = ? 
      AND TABLE_NAME = 'attendance' 
      AND COLUMN_NAME IN ('clock_in_location', 'clock_out_location', 'latitude', 'longitude', 'total_working_hours')
    `, [dbConfig.database]);

    if (columns.length === 5) {
      console.log('✅ All columns verified successfully!');
      console.log('Columns added:', columns.map(c => c.COLUMN_NAME).join(', '));
    } else {
      console.warn('⚠️  Some columns may be missing. Found:', columns.length, 'out of 5');
    }

  } catch (error) {
    if (error.code === 'ER_DUP_FIELDNAME') {
      console.log('⚠️  Some columns already exist. This is okay - migration may have been partially applied.');
      console.log('Attempting to add only missing columns...');
      
      // Try to add columns individually, ignoring errors for existing ones
      try {
        await connection.query('ALTER TABLE attendance ADD COLUMN clock_in_location VARCHAR(255) NULL AFTER timestamp');
      } catch (e) {
        if (e.code !== 'ER_DUP_FIELDNAME') throw e;
      }
      try {
        await connection.query('ALTER TABLE attendance ADD COLUMN clock_out_location VARCHAR(255) NULL AFTER clock_in_location');
      } catch (e) {
        if (e.code !== 'ER_DUP_FIELDNAME') throw e;
      }
      try {
        await connection.query('ALTER TABLE attendance ADD COLUMN latitude DECIMAL(10, 8) NULL AFTER clock_out_location');
      } catch (e) {
        if (e.code !== 'ER_DUP_FIELDNAME') throw e;
      }
      try {
        await connection.query('ALTER TABLE attendance ADD COLUMN longitude DECIMAL(11, 8) NULL AFTER latitude');
      } catch (e) {
        if (e.code !== 'ER_DUP_FIELDNAME') throw e;
      }
      try {
        await connection.query('ALTER TABLE attendance ADD COLUMN total_working_hours DECIMAL(5, 2) NULL AFTER total_worked_minutes');
      } catch (e) {
        if (e.code !== 'ER_DUP_FIELDNAME') throw e;
      }
      
      console.log('✅ Migration completed (some columns may have already existed)');
    } else {
      console.error('❌ Migration failed:', error.message);
      process.exit(1);
    }
  } finally {
    if (connection) {
      await connection.end();
      console.log('Database connection closed.');
    }
  }
}

runMigration();






