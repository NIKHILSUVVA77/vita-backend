import express from 'express';
import { requireAuth } from '../middleware/auth.js';

export const activityRouter = express.Router();

activityRouter.post('/logs', requireAuth(), async (req, res) => {
  const events = Array.isArray(req.body) ? req.body : [];
  const db = req.db;

  if (events.length === 0) {
    return res.status(400).json({ error: 'No activity records provided' });
  }

  const values = events.map((e) => [
    req.user.id,
    new Date(e.ts_start),
    new Date(e.ts_end),
    e.source_type || 'desk',
    e.app_name || e.url || '',
    e.category || 'general',
    e.productive_flag ? 1 : 0,
    e.idle_flag ? 1 : 0,
    e.duration_sec || 0
  ]);

  await db.query(
    `INSERT INTO activity_logs 
    (user_id, ts_start, ts_end, source_type, app_name, category, productive_flag, idle_flag, duration_sec) 
    VALUES ?`,
    [values]
  );

  events.forEach((event) => {
    req.io.to(`activity:${req.user.id}`).emit('activity', {
      ...event,
      user_id: req.user.id
    });
  });

  return res.json({ inserted: events.length });
});

activityRouter.get('/logs/me', requireAuth(), async (req, res) => {
  const db = req.db;
  const [rows] = await db.query(
    'SELECT * FROM activity_logs WHERE user_id = ? ORDER BY ts_start DESC LIMIT 200',
    [req.user.id]
  );
  return res.json(rows);
});

activityRouter.get('/desk-time/me', requireAuth(), async (req, res) => {
  const db = req.db;
  const [rows] = await db.query(
    'SELECT * FROM desk_time WHERE user_id = ? ORDER BY date DESC LIMIT 30',
    [req.user.id]
  );
  return res.json(rows);
});











