import express from 'express';
import { requireAuth } from '../middleware/auth.js';

export const projectsRouter = express.Router();

projectsRouter.post('/', requireAuth(['manager', 'admin']), async (req, res) => {
  const { name, description, status, start_date, end_date } = req.body;
  if (!name) return res.status(400).json({ error: 'Name required' });

  const db = req.db;
  const [result] = await db.query(
    `INSERT INTO projects (name, description, manager_id, status, start_date, end_date) 
    VALUES (?, ?, ?, ?, ?, ?)`,
    [
      name,
      description || '',
      req.user.id,
      status || 'active',
      start_date || null,
      end_date || null
    ]
  );

  return res.status(201).json({ id: result.insertId, name, description, status });
});

projectsRouter.get('/', requireAuth(), async (req, res) => {
  const db = req.db;
  const [rows] = await db.query('SELECT * FROM projects ORDER BY created_at DESC LIMIT 200');
  return res.json(rows);
});

projectsRouter.get('/:id', requireAuth(), async (req, res) => {
  const db = req.db;
  const [rows] = await db.query('SELECT * FROM projects WHERE id = ?', [req.params.id]);
  const project = rows[0];
  if (!project) return res.status(404).json({ error: 'Not found' });
  return res.json(project);
});

projectsRouter.patch('/:id', requireAuth(['manager', 'admin']), async (req, res) => {
  const fields = ['name', 'description', 'status', 'start_date', 'end_date', 'progress_pct'];
  const updates = [];
  const params = [];

  fields.forEach((field) => {
    if (req.body[field] !== undefined) {
      updates.push(`${field} = ?`);
      params.push(req.body[field]);
    }
  });

  if (!updates.length) return res.status(400).json({ error: 'No fields to update' });

  params.push(req.params.id);
  const db = req.db;
  await db.query(`UPDATE projects SET ${updates.join(', ')} WHERE id = ?`, params);
  return res.json({ ok: true });
});









