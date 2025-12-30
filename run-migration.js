import mysql from 'mysql2/promise';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

async function runMigration() {
  const pool = mysql.createPool({
    host: 'localhost',
    port: 3306,
    user: 'root',
    password: 'root',
    database: 'employee_monitoring',
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0
  });

  try {
    console.log('Connecting to database...');
    const conn = await pool.getConnection();
    console.log('✓ Connected to database');

    // Read all SQL files in db folder and execute them in alphabetical order
    const dbDir = path.join(__dirname, 'db');
    const files = fs.readdirSync(dbDir).filter(f => f.endsWith('.sql')).sort();
    for (const file of files) {
      const migrationPath = path.join(dbDir, file);
      console.log(`\nApplying ${file}...`);
      const migrationSQL = fs.readFileSync(migrationPath, 'utf-8');
      const statements = migrationSQL.split(';').map(s => s.trim()).filter(Boolean);
      for (const stmt of statements) {
        try {
          console.log(`Executing: ${stmt.substring(0, 80)}...`);
          await conn.execute(stmt);
          console.log('✓ Success');
        } catch (err) {
          // ignore duplicate column/table errors to make migrations idempotent
          const msg = err.message || '';
          if (msg.includes('Duplicate') || msg.includes('already exists') || msg.includes('ER_DUP')) {
            console.warn(`⚠ Skipping (already applied): ${msg}`);
            continue;
          }
          throw err;
        }
      }
    }

    // Check table schema
    console.log('\nCurrent users table schema:');
    const [columns] = await conn.execute('DESCRIBE users');
    console.table(columns);

    conn.release();
    console.log('\n✓ Migration completed successfully');
    process.exit(0);
  } catch (error) {
    console.error('✗ Migration failed:', error.message);
    process.exit(1);
  }
}

runMigration();
