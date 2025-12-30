import express from 'express';
import { requireAuth } from '../middleware/auth.js';

export const dashboardRouter = express.Router();

dashboardRouter.get('/manager/overview', requireAuth(['manager', 'admin']), async (req, res) => {
  const db = req.db;
  const [users] = await db.query(
    'SELECT id, name, role, status FROM users ORDER BY name LIMIT 200'
  );
  const [projects] = await db.query(
    'SELECT id, name, status, progress_pct FROM projects ORDER BY updated_at DESC LIMIT 20'
  );
  return res.json({
    metrics: {
      productivity_pct: 78,
      idle_pct: 12,
      worked_hours: 6.5,
      attendance_rate: 0.92
    },
    online: users.filter((u) => u.status === 'online').length,
    offline: users.filter((u) => u.status !== 'online').length,
    projects
  });
});

// Team leader overview endpoint (same as manager but accepts teamleader role)
dashboardRouter.get('/teamleader/overview', requireAuth(['teamleader', 'manager', 'admin', 'cfo', 'ceo']), async (req, res) => {
  const db = req.db;
  const [users] = await db.query(
    'SELECT id, name, role, status FROM users ORDER BY name LIMIT 200'
  );
  const [projects] = await db.query(
    'SELECT id, name, status, progress_pct FROM projects ORDER BY updated_at DESC LIMIT 20'
  );
  return res.json({
    metrics: {
      productivity_pct: 78,
      idle_pct: 12,
      worked_hours: 6.5,
      attendance_rate: 0.92
    },
    online: users.filter((u) => u.status === 'online').length,
    offline: users.filter((u) => u.status !== 'online').length,
    projects
  });
});

dashboardRouter.get('/manager/timeline', requireAuth(['manager', 'admin']), async (req, res) => {
  const { user_id } = req.query;
  const db = req.db;
  const [logs] = await db.query(
    'SELECT * FROM activity_logs WHERE user_id = ? ORDER BY ts_start DESC LIMIT 100',
    [user_id]
  );
  return res.json(logs);
});









