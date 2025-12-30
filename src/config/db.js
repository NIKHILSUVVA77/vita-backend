import mysql from 'mysql2/promise';

let pool;

export function createDbPool() {
  if (pool) return pool;

  pool = mysql.createPool({
    host: process.env.DB_HOST || 'localhost',
    port: process.env.DB_PORT ? Number(process.env.DB_PORT) : 3306,
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || 'root',
    database: process.env.DB_NAME || 'employee_monitoring',
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0
  });
  return pool;
}

export async function closeDbPool() {
  if (pool) {
    try {
      await pool.end();
    } catch (err) {
      // ignore
    }
    pool = undefined;
  }
}











