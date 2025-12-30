import express from 'express';
import http from 'http';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import { Server as SocketIOServer } from 'socket.io';
import dotenv from 'dotenv';

import { createDbPool, closeDbPool } from './config/db.js';
import { authRouter } from './routes/auth.js';
import { attendanceRouter } from './routes/attendance.js';
import { activityRouter } from './routes/activity.js';
import { tasksRouter } from './routes/tasks.js';
import { projectsRouter } from './routes/projects.js';
import { reportsRouter } from './routes/reports.js';
import { dashboardRouter } from './routes/dashboard.js';
import { settingsRouter } from './routes/settings.js';
import { leavesRouter } from './routes/leaves.js';
import { holidaysRouter } from './routes/holidays.js';
import { dailyReportsRouter } from './routes/dailyReports.js';
import { expendituresRouter } from './routes/expenditures.js';
import { autoCloseOpenAttendance } from './utils/attendanceAutoClose.js';

dotenv.config({ path: process.env.ENV_PATH || undefined });

const app = express();
const server = http.createServer(app);
const io = new SocketIOServer(server, {
  cors: {
    origin: process.env.ALLOW_ORIGIN || 'http://localhost:5173',
    methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE'],
    credentials: true
  }
});

const PORT = process.env.PORT || 4000;

app.use(
  cors({
    origin: process.env.ALLOW_ORIGIN || 'http://localhost:5173',
    credentials: true,
    methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE'],
    allowedHeaders: ['Content-Type', 'Authorization']
  })
);
app.use(helmet());
app.use(express.json({ limit: '1mb' }));
app.use(morgan('dev'));

// Create a single DB pool and attach to requests
const dbPool = createDbPool();
app.use((req, _res, next) => {
  req.db = dbPool;
  req.io = io;
  next();
});

app.get('/api/v1/health', (_req, res) =>
  res.json({ status: 'ok', ts: new Date().toISOString() })
);

app.use('/api/v1/auth', authRouter);
app.use('/api/v1/attendance', attendanceRouter);
app.use('/api/v1/activity', activityRouter);
app.use('/api/v1/tasks', tasksRouter);
app.use('/api/v1/projects', projectsRouter);
app.use('/api/v1/reports', reportsRouter);
app.use('/api/v1/dashboard', dashboardRouter);
app.use('/api/v1/settings', settingsRouter);
app.use('/api/v1/leaves', leavesRouter);
app.use('/api/v1/holidays', holidaysRouter);
app.use('/api/v1/daily-reports', dailyReportsRouter);
app.use('/api/v1/expenditures', expendituresRouter);

app.use((err, _req, res, _next) => {
  // eslint-disable-next-line no-console
  console.error(err);
  res.status(err.status || 500).json({ error: err.message || 'Server error' });
});

server.on('error', (err) => {
  if (err.code === 'EADDRINUSE') {
    console.error(`\n❌ Port ${PORT} is already in use.`);
    console.error('Please either:');
    console.error(`  1. Stop the process using port ${PORT}`);
    console.error('  2. Set a different PORT in your .env file\n');
    console.error('To find and kill the process:');
    console.error(`  Windows: netstat -ano | findstr :${PORT}`);
    console.error(`  Then: taskkill /F /PID <PID>\n`);
  } else {
    console.error('Server error:', err);
  }
  process.exit(1);
});

server.listen(PORT, () => {
  // eslint-disable-next-line no-console
  console.log(`✅ API listening on port ${PORT}`);
  
  // Start auto-close scheduler: Check every 15 minutes for OPEN records to close
  setInterval(async () => {
    try {
      await autoCloseOpenAttendance(dbPool);
    } catch (err) {
      console.error('Error in auto-close scheduler:', err);
    }
  }, 15 * 60 * 1000); // Run every 15 minutes
  
  // Also run immediately on startup
  setTimeout(async () => {
    try {
      await autoCloseOpenAttendance(dbPool);
    } catch (err) {
      console.error('Error in initial auto-close check:', err);
    }
  }, 5000); // Wait 5 seconds after server starts
});

// Graceful shutdown
async function shutdown(signal) {
  console.log(`Received ${signal}. Shutting down...`);
  try {
    server.close(() => {
      console.log('HTTP server closed');
    });
    // close DB pool
    await closeDbPool();
    console.log('DB pool closed');
    process.exit(0);
  } catch (err) {
    console.error('Error during shutdown', err);
    process.exit(1);
  }
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));



