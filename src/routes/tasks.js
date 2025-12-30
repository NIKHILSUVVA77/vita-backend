import express from 'express';
import { taskSchema } from '../utils/validators.js';
import { requireAuth } from '../middleware/auth.js';

export const tasksRouter = express.Router();

tasksRouter.post('/', requireAuth(['teamleader', 'manager', 'admin', 'cfo', 'ceo']), async (req, res) => {
  try {
    const parsed = taskSchema.safeParse(req.body);
    if (!parsed.success) {
      console.error('Task validation error:', parsed.error);
      return res.status(400).json({ error: parsed.error.flatten() });
    }

    const data = parsed.data;
    const db = req.db;
    
    // Convert assignee_id to number if it's a string
    const assigneeId = data.assignee_id ? parseInt(data.assignee_id) : null;
    
    // Validate assignee_id exists if provided
    if (assigneeId) {
      const [userRows] = await db.query('SELECT id FROM users WHERE id = ?', [assigneeId]);
      if (userRows.length === 0) {
        return res.status(400).json({ error: 'Invalid assignee_id: user not found' });
      }
    }
    
    const [result] = await db.query(
      `INSERT INTO tasks (title, description, project_id, assignee_id, status, priority, due_date, created_by) 
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        data.title,
        data.description || '',
        data.project_id || null,
        assigneeId,
        data.status || 'todo',
        data.priority || 'medium',
        data.due_date || null,
        req.user.id
      ]
    );

    return res.status(201).json({ id: result.insertId, ...data });
  } catch (err) {
    console.error('Error creating task:', err);
    return res.status(500).json({ error: err.message || 'Failed to create task' });
  }
});

tasksRouter.get('/', requireAuth(), async (req, res) => {
  const { assignee, status, project } = req.query;
  const db = req.db;
  const filters = [];
  const params = [];

  // Regular users (employees) can only see tasks assigned to them
  // Managers and admins can see all tasks (unless filtered by assignee query param)
  if (req.user.role === 'user') {
    filters.push('assignee_id = ?');
    params.push(req.user.id);
  } else if (assignee) {
    // Managers/admins can filter by assignee if provided
    filters.push('assignee_id = ?');
    params.push(assignee);
  }

  if (status) {
    filters.push('status = ?');
    params.push(status);
  }
  if (project) {
    filters.push('project_id = ?');
    params.push(project);
  }

  const whereClause = filters.length ? `WHERE ${filters.join(' AND ')}` : '';
  const [rows] = await db.query(
    `SELECT t.*, u.name as assignee_name 
     FROM tasks t 
     LEFT JOIN users u ON t.assignee_id = u.id 
     ${whereClause} 
     ORDER BY t.due_date ASC LIMIT 200`,
    params
  );

  return res.json(rows);
});

tasksRouter.patch('/:id', requireAuth(), async (req, res) => {
  const db = req.db;
  const taskId = parseInt(req.params.id);
  
  // Check if task exists and user has permission
  const [taskRows] = await db.query('SELECT * FROM tasks WHERE id = ?', [taskId]);
  if (taskRows.length === 0) {
    return res.status(404).json({ error: 'Task not found' });
  }
  
  const task = taskRows[0];
  
  // Regular users can only update tasks assigned to them, and only status
  // Managers/admins can update any field
  if (req.user.role === 'user') {
    if (task.assignee_id !== req.user.id) {
      return res.status(403).json({ error: 'You can only update tasks assigned to you' });
    }
    // Employees can only update status
    if (req.body.status === undefined) {
      return res.status(400).json({ error: 'Employees can only update task status' });
    }
  }
  
  const fields = req.user.role === 'user' 
    ? ['status'] 
    : ['title', 'description', 'status', 'priority', 'assignee_id', 'due_date'];
  const updates = [];
  const params = [];
  const oldStatus = task.status;
  const newStatus = req.body.status;

  fields.forEach((field) => {
    if (req.body[field] !== undefined) {
      updates.push(`${field} = ?`);
      params.push(req.body[field]);
    }
  });

  if (!updates.length) return res.status(400).json({ error: 'No fields to update' });

  params.push(taskId);
  
  // Update task
  await db.query(`UPDATE tasks SET ${updates.join(', ')} WHERE id = ?`, params);
  
  // If status changed
  if (newStatus && newStatus !== oldStatus) {
    // If moving forward and clear_previous flag is set, clear previous status activities
    const statusOrder = ['todo', 'in_progress', 'in_testing', 'review', 'deployed', 'done'];
    const oldIndex = statusOrder.indexOf(oldStatus);
    const newIndex = statusOrder.indexOf(newStatus);
    
    if (req.body.clear_previous && oldIndex !== -1 && newIndex !== -1 && newIndex > oldIndex) {
      // Clear activities for old status and all statuses between old and new when moving forward
      const statusesToClear = statusOrder.slice(oldIndex, newIndex);
      if (statusesToClear.length > 0) {
        const placeholders = statusesToClear.map(() => '?').join(',');
        await db.query(
          `DELETE FROM task_activities 
           WHERE task_id = ? AND status IN (${placeholders})`,
          [taskId, ...statusesToClear]
        );
      }
    }
    
    // If activity_note is provided, save it
    if (req.body.activity_note) {
      const activityNote = req.body.activity_note.trim();
      if (activityNote.length >= 10 && activityNote.length <= 250) {
        await db.query(
          `INSERT INTO task_activities (task_id, user_id, status, description) 
           VALUES (?, ?, ?, ?)`,
          [taskId, req.user.id, newStatus, activityNote]
        );
      }
    }
  }
  
  return res.json({ ok: true });
});

// Get task activities
tasksRouter.get('/:id/activities', requireAuth(), async (req, res) => {
  const db = req.db;
  const taskId = parseInt(req.params.id);
  
  // Check if task exists and user has permission
  const [taskRows] = await db.query('SELECT * FROM tasks WHERE id = ?', [taskId]);
  if (taskRows.length === 0) {
    return res.status(404).json({ error: 'Task not found' });
  }
  
  const task = taskRows[0];
  
  // Regular users can only see activities for tasks assigned to them
  if (req.user.role === 'user' && task.assignee_id !== req.user.id) {
    return res.status(403).json({ error: 'Access denied' });
  }
  
  const [activities] = await db.query(
    `SELECT ta.*, u.name as user_name 
     FROM task_activities ta
     LEFT JOIN users u ON ta.user_id = u.id
     WHERE ta.task_id = ?
     ORDER BY ta.created_at DESC`,
    [taskId]
  );
  
  return res.json(activities);
});

// Delete a task activity
tasksRouter.delete('/:id/activities/:activityId', requireAuth(), async (req, res) => {
  const db = req.db;
  const taskId = parseInt(req.params.id);
  const activityId = parseInt(req.params.activityId);
  
  // Check if task exists
  const [taskRows] = await db.query('SELECT * FROM tasks WHERE id = ?', [taskId]);
  if (taskRows.length === 0) {
    return res.status(404).json({ error: 'Task not found' });
  }
  
  const task = taskRows[0];
  
  // Check if activity exists and belongs to this task
  const [activityRows] = await db.query(
    'SELECT * FROM task_activities WHERE id = ? AND task_id = ?',
    [activityId, taskId]
  );
  if (activityRows.length === 0) {
    return res.status(404).json({ error: 'Activity not found' });
  }
  
  // Regular users can only delete their own activities
  if (req.user.role === 'user' && activityRows[0].user_id !== req.user.id) {
    return res.status(403).json({ error: 'You can only delete your own activities' });
  }
  
  await db.query('DELETE FROM task_activities WHERE id = ?', [activityId]);
  
  return res.json({ ok: true });
});





