import express from 'express';
import { requireAuth } from '../middleware/auth.js';

export const dailyReportsRouter = express.Router();

// Get daily reports (with filters for managers)
dailyReportsRouter.get('/', requireAuth(), async (req, res) => {
  const db = req.db;
  const { startDate, endDate, employeeId, projectName } = req.query;
  
  const filters = [];
  const params = [];
  
  // Regular users can only see their own reports
  if (req.user.role === 'user') {
    filters.push('dr.user_id = ?');
    params.push(req.user.id);
  } else if (employeeId) {
    // Managers/admins can filter by employee
    filters.push('dr.user_id = ?');
    params.push(employeeId);
  }
  
  if (startDate) {
    filters.push('dr.report_date >= ?');
    params.push(startDate);
  }
  
  if (endDate) {
    filters.push('dr.report_date <= ?');
    params.push(endDate);
  }
  
  if (projectName) {
    filters.push('(dr.project_name LIKE ? OR p.name LIKE ?)');
    const projectPattern = `%${projectName}%`;
    params.push(projectPattern, projectPattern);
  }
  
  const whereClause = filters.length ? `WHERE ${filters.join(' AND ')}` : '';
  
  const [rows] = await db.query(
    `SELECT dr.*, u.name as employee_name, u.email as employee_email, p.name as project_name_from_db
     FROM daily_reports dr
     LEFT JOIN users u ON dr.user_id = u.id
     LEFT JOIN projects p ON dr.project_id = p.id
     ${whereClause}
     ORDER BY dr.report_date DESC, dr.created_at DESC
     LIMIT 500`,
    params
  );
  
  // Format the response
  const reports = rows.map(row => ({
    id: row.id,
    userId: row.user_id,
    employeeName: row.employee_name,
    employeeEmail: row.employee_email,
    reportDate: row.report_date,
    projectId: row.project_id,
    projectName: row.project_name || row.project_name_from_db || 'N/A',
    taskDescription: row.task_description,
    timeSpentHours: parseFloat(row.time_spent_hours) || 0,
    timeSpentMinutes: parseInt(row.time_spent_minutes) || 0,
    totalMinutes: (parseFloat(row.time_spent_hours) || 0) * 60 + (parseInt(row.time_spent_minutes) || 0),
    createdAt: row.created_at,
    updatedAt: row.updated_at
  }));
  
  return res.json(reports);
});

// Get aggregated statistics (for teamleaders/managers)
dailyReportsRouter.get('/stats', requireAuth(['teamleader', 'manager', 'admin', 'cfo', 'ceo']), async (req, res) => {
  const db = req.db;
  const { startDate, endDate, employeeId, projectName } = req.query;
  
  const filters = [];
  const params = [];
  
  if (employeeId) {
    filters.push('dr.user_id = ?');
    params.push(employeeId);
  }
  
  if (startDate) {
    filters.push('dr.report_date >= ?');
    params.push(startDate);
  }
  
  if (endDate) {
    filters.push('dr.report_date <= ?');
    params.push(endDate);
  }
  
  if (projectName) {
    filters.push('(dr.project_name LIKE ? OR p.name LIKE ?)');
    const projectPattern = `%${projectName}%`;
    params.push(projectPattern, projectPattern);
  }
  
  const whereClause = filters.length ? `WHERE ${filters.join(' AND ')}` : '';
  
  // Total hours per employee
  const [employeeStats] = await db.query(
    `SELECT 
       u.id as user_id,
       u.name as employee_name,
       SUM(dr.time_spent_hours) as total_hours,
       SUM(dr.time_spent_minutes) as total_minutes,
       COUNT(dr.id) as report_count
     FROM daily_reports dr
     LEFT JOIN users u ON dr.user_id = u.id
     LEFT JOIN projects p ON dr.project_id = p.id
     ${whereClause}
     GROUP BY u.id, u.name
     ORDER BY total_hours DESC`,
    params
  );
  
  // Total hours per project
  const [projectStats] = await db.query(
    `SELECT 
       COALESCE(dr.project_name, p.name, 'N/A') as project_name,
       SUM(dr.time_spent_hours) as total_hours,
       SUM(dr.time_spent_minutes) as total_minutes,
       COUNT(dr.id) as report_count
     FROM daily_reports dr
     LEFT JOIN projects p ON dr.project_id = p.id
     ${whereClause}
     GROUP BY COALESCE(dr.project_name, p.name, 'N/A')
     ORDER BY total_hours DESC`,
    params
  );
  
  // Format stats
  const employeeStatsFormatted = employeeStats.map(stat => ({
    userId: stat.user_id,
    employeeName: stat.employee_name,
    totalHours: parseFloat(stat.total_hours) || 0,
    totalMinutes: parseInt(stat.total_minutes) || 0,
    totalTimeMinutes: (parseFloat(stat.total_hours) || 0) * 60 + (parseInt(stat.total_minutes) || 0),
    reportCount: parseInt(stat.report_count) || 0
  }));
  
  const projectStatsFormatted = projectStats.map(stat => ({
    projectName: stat.project_name,
    totalHours: parseFloat(stat.total_hours) || 0,
    totalMinutes: parseInt(stat.total_minutes) || 0,
    totalTimeMinutes: (parseFloat(stat.total_hours) || 0) * 60 + (parseInt(stat.total_minutes) || 0),
    reportCount: parseInt(stat.report_count) || 0
  }));
  
  return res.json({
    employeeStats: employeeStatsFormatted,
    projectStats: projectStatsFormatted
  });
});

// Create a new daily report
dailyReportsRouter.post('/', requireAuth(), async (req, res) => {
  const db = req.db;
  const { reportDate, projectId, projectName, taskDescription, timeSpentHours, timeSpentMinutes } = req.body;
  
  // Validation
  if (!reportDate || !taskDescription || (timeSpentHours === undefined && timeSpentMinutes === undefined)) {
    return res.status(400).json({ error: 'Missing required fields: reportDate, taskDescription, and timeSpentHours/timeSpentMinutes' });
  }
  
  const hours = parseFloat(timeSpentHours) || 0;
  const minutes = parseInt(timeSpentMinutes) || 0;
  
  if (hours < 0 || minutes < 0 || minutes >= 60) {
    return res.status(400).json({ error: 'Invalid time values' });
  }
  
  try {
    const [result] = await db.query(
      `INSERT INTO daily_reports (user_id, report_date, project_id, project_name, task_description, time_spent_hours, time_spent_minutes)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        req.user.id,
        reportDate,
        projectId || null,
        projectName || null,
        taskDescription,
        hours,
        minutes
      ]
    );
    
    return res.status(201).json({ id: result.insertId, message: 'Daily report created successfully' });
  } catch (err) {
    console.error('Error creating daily report:', err);
    return res.status(500).json({ error: err.message || 'Failed to create daily report' });
  }
});

// Update a daily report (only same day for employees)
dailyReportsRouter.patch('/:id', requireAuth(), async (req, res) => {
  const db = req.db;
  const reportId = parseInt(req.params.id);
  
  // Check if report exists
  const [reportRows] = await db.query('SELECT * FROM daily_reports WHERE id = ?', [reportId]);
  if (reportRows.length === 0) {
    return res.status(404).json({ error: 'Report not found' });
  }
  
  const report = reportRows[0];
  
  // Regular users can only update their own reports
  if (req.user.role === 'user') {
    if (report.user_id !== req.user.id) {
      return res.status(403).json({ error: 'You can only update your own reports' });
    }
  }
  
  const fields = ['report_date', 'project_id', 'project_name', 'task_description', 'time_spent_hours', 'time_spent_minutes'];
  const updates = [];
  const params = [];
  
  fields.forEach((field) => {
    if (req.body[field] !== undefined) {
      updates.push(`${field} = ?`);
      params.push(req.body[field]);
    }
  });
  
  if (!updates.length) {
    return res.status(400).json({ error: 'No fields to update' });
  }
  
  // Validate time if provided
  if (req.body.time_spent_minutes !== undefined) {
    const minutes = parseInt(req.body.time_spent_minutes);
    if (minutes < 0 || minutes >= 60) {
      return res.status(400).json({ error: 'Invalid minutes value (0-59)' });
    }
  }
  
  params.push(reportId);
  
  await db.query(`UPDATE daily_reports SET ${updates.join(', ')} WHERE id = ?`, params);
  
  return res.json({ ok: true, message: 'Report updated successfully' });
});

// Delete a daily report (only same day for employees)
dailyReportsRouter.delete('/:id', requireAuth(), async (req, res) => {
  const db = req.db;
  const reportId = parseInt(req.params.id);
  
  // Check if report exists
  const [reportRows] = await db.query('SELECT * FROM daily_reports WHERE id = ?', [reportId]);
  if (reportRows.length === 0) {
    return res.status(404).json({ error: 'Report not found' });
  }
  
  const report = reportRows[0];
  
  // Regular users can only delete their own reports and only on the same day
  if (req.user.role === 'user') {
    if (report.user_id !== req.user.id) {
      return res.status(403).json({ error: 'You can only delete your own reports' });
    }
    
    const today = new Date().toISOString().split('T')[0];
    const reportDate = new Date(report.report_date).toISOString().split('T')[0];
    
    if (reportDate !== today) {
      return res.status(403).json({ error: 'You can only delete reports from the same day' });
    }
  }
  
  await db.query('DELETE FROM daily_reports WHERE id = ?', [reportId]);
  
  return res.json({ ok: true, message: 'Report deleted successfully' });
});

