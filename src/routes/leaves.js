import express from 'express';
import { requireAuth } from '../middleware/auth.js';
import { z } from 'zod';

export const leavesRouter = express.Router();

// Validation schema for leave request
const leaveRequestSchema = z.object({
  start_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Invalid date format. Use YYYY-MM-DD'),
  end_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Invalid date format. Use YYYY-MM-DD'),
  reason: z.string().optional().nullable()
});

// Validation schema for leave review
const leaveReviewSchema = z.object({
  action: z.enum(['approve', 'reject']),
  review_notes: z.string().optional().nullable()
});

// Helper function to calculate total days (inclusive of start and end dates)
const calculateTotalDays = (startDate, endDate) => {
  const start = new Date(startDate);
  const end = new Date(endDate);
  const diffTime = Math.abs(end - start);
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24)) + 1; // +1 to include both start and end dates
  return diffDays;
};

// Helper function to check for overlapping leave requests
const checkOverlappingLeaves = async (db, employeeId, startDate, endDate, excludeId = null) => {
  let query = `
    SELECT id FROM leave_requests 
    WHERE employee_id = ? 
      AND status IN ('pending', 'approved')
      AND (
        (start_date <= ? AND end_date >= ?) OR
        (start_date <= ? AND end_date >= ?) OR
        (start_date >= ? AND end_date <= ?)
      )
  `;
  const params = [employeeId, startDate, startDate, endDate, endDate, startDate, endDate];
  
  if (excludeId) {
    query += ' AND id != ?';
    params.push(excludeId);
  }
  
  const [rows] = await db.query(query, params);
  return rows.length > 0;
};

// POST /leaves - Employee creates a leave request
leavesRouter.post('/', requireAuth(), async (req, res) => {
  try {
    // Only employees can create leave requests
    if (req.user.role !== 'user') {
      return res.status(403).json({ error: 'Only employees can create leave requests' });
    }

    const validated = leaveRequestSchema.parse(req.body);
    const { start_date, end_date, reason } = validated;

    // Validate dates
    const startDate = new Date(start_date + 'T00:00:00');
    const endDate = new Date(end_date + 'T00:00:00');
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    // Prevent past dates (optional validation)
    if (startDate < today) {
      return res.status(400).json({ error: 'Cannot apply leave for past dates' });
    }

    // Validate date range
    if (endDate < startDate) {
      return res.status(400).json({ error: 'End date must be after or equal to start date' });
    }

    // Check for overlapping leaves
    const db = req.db;
    const hasOverlap = await checkOverlappingLeaves(db, req.user.id, start_date, end_date);
    if (hasOverlap) {
      return res.status(400).json({ error: 'You already have a pending or approved leave for these dates' });
    }

    // Calculate total days
    const totalDays = calculateTotalDays(start_date, end_date);

    // Insert leave request
    const [result] = await db.query(
      `INSERT INTO leave_requests 
       (employee_id, start_date, end_date, total_days, reason, status) 
       VALUES (?, ?, ?, ?, ?, 'pending')`,
      [req.user.id, start_date, end_date, totalDays, reason || null]
    );

    res.status(201).json({
      message: 'Leave request submitted successfully',
      leaveRequest: {
        id: result.insertId,
        employee_id: req.user.id,
        start_date,
        end_date,
        total_days: totalDays,
        reason,
        status: 'pending'
      }
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ error: error.errors[0].message });
    }
    console.error('Error creating leave request:', error);
    res.status(500).json({ error: 'Failed to create leave request' });
  }
});

// GET /leaves - Get leave requests (employee sees own, manager sees all)
leavesRouter.get('/', requireAuth(), async (req, res) => {
  try {
    const { status, employee_id, start_date, end_date } = req.query;
    const isManager = req.user.role === 'teamleader' || req.user.role === 'manager' || req.user.role === 'admin' || req.user.role === 'cfo' || req.user.role === 'ceo';

    let query = `
      SELECT 
        lr.id,
        lr.employee_id,
        lr.start_date,
        lr.end_date,
        lr.total_days,
        lr.reason,
        lr.status,
        lr.submitted_at,
        lr.reviewed_by,
        lr.reviewed_at,
        lr.review_notes,
        u.name as employee_name,
        u.employee_id as employee_code,
        u.email as employee_email,
        reviewer.name as reviewer_name
      FROM leave_requests lr
      JOIN users u ON lr.employee_id = u.id
      LEFT JOIN users reviewer ON lr.reviewed_by = reviewer.id
      WHERE 1=1
    `;
    const params = [];

    // Filter by employee (employees only see their own)
    if (!isManager) {
      query += ' AND lr.employee_id = ?';
      params.push(req.user.id);
    } else if (employee_id) {
      query += ' AND lr.employee_id = ?';
      params.push(employee_id);
    }

    // Filter by status
    if (status) {
      query += ' AND lr.status = ?';
      params.push(status);
    }

    // Filter by date range
    if (start_date) {
      query += ' AND lr.end_date >= ?';
      params.push(start_date);
    }
    if (end_date) {
      query += ' AND lr.start_date <= ?';
      params.push(end_date);
    }

    query += ' ORDER BY lr.submitted_at DESC';

    const db = req.db;
    const [rows] = await db.query(query, params);

    res.json(rows);
  } catch (error) {
    console.error('Error fetching leave requests:', error);
    res.status(500).json({ error: 'Failed to fetch leave requests' });
  }
});

// GET /leaves/pending - Get pending leave requests (for teamleaders/managers)
leavesRouter.get('/pending', requireAuth(), async (req, res) => {
  try {
    if (req.user.role !== 'teamleader' && req.user.role !== 'manager' && req.user.role !== 'admin' && req.user.role !== 'cfo' && req.user.role !== 'ceo') {
      return res.status(403).json({ error: 'Only teamleaders/managers can view pending requests' });
    }

    const db = req.db;
    const [rows] = await db.query(
      `SELECT 
        lr.id,
        lr.employee_id,
        lr.start_date,
        lr.end_date,
        lr.total_days,
        lr.reason,
        lr.status,
        lr.submitted_at,
        u.name as employee_name,
        u.employee_id as employee_code,
        u.email as employee_email,
        u.department
      FROM leave_requests lr
      JOIN users u ON lr.employee_id = u.id
      WHERE lr.status = 'pending'
      ORDER BY lr.submitted_at ASC`
    );

    res.json(rows);
  } catch (error) {
    console.error('Error fetching pending leave requests:', error);
    res.status(500).json({ error: 'Failed to fetch pending leave requests' });
  }
});

// PUT /leaves/:id/review - TeamLeader/Manager approves or rejects leave request
leavesRouter.put('/:id/review', requireAuth(), async (req, res) => {
  try {
    if (req.user.role !== 'teamleader' && req.user.role !== 'manager' && req.user.role !== 'admin' && req.user.role !== 'cfo' && req.user.role !== 'ceo') {
      return res.status(403).json({ error: 'Only teamleaders/managers can review leave requests' });
    }

    const validated = leaveReviewSchema.parse(req.body);
    const { action, review_notes } = validated;
    const leaveId = parseInt(req.params.id);

    // Check if leave request exists and is pending
    const db = req.db;
    const [leaves] = await db.query(
      'SELECT * FROM leave_requests WHERE id = ?',
      [leaveId]
    );

    if (leaves.length === 0) {
      return res.status(404).json({ error: 'Leave request not found' });
    }

    const leave = leaves[0];
    if (leave.status !== 'pending') {
      return res.status(400).json({ error: 'Leave request has already been reviewed' });
    }

    // Update leave request
    const newStatus = action === 'approve' ? 'approved' : 'rejected';
    await db.query(
      `UPDATE leave_requests 
       SET status = ?, reviewed_by = ?, reviewed_at = NOW(), review_notes = ?
       WHERE id = ?`,
      [newStatus, req.user.id, review_notes || null, leaveId]
    );

    res.json({
      message: `Leave request ${newStatus} successfully`,
      leaveRequest: {
        id: leaveId,
        status: newStatus,
        reviewed_by: req.user.id,
        reviewed_at: new Date()
      }
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ error: error.errors[0].message });
    }
    console.error('Error reviewing leave request:', error);
    res.status(500).json({ error: 'Failed to review leave request' });
  }
});

// GET /leaves/history - Get leave history for an employee
leavesRouter.get('/history', requireAuth(), async (req, res) => {
  try {
    const { employee_id } = req.query;
    const isManager = req.user.role === 'teamleader' || req.user.role === 'manager' || req.user.role === 'admin' || req.user.role === 'cfo' || req.user.role === 'ceo';
    const targetEmployeeId = isManager && employee_id ? employee_id : req.user.id;

    // If manager is viewing another employee's history, allow it
    // Otherwise, employees can only see their own
    if (!isManager && targetEmployeeId !== req.user.id) {
      return res.status(403).json({ error: 'You can only view your own leave history' });
    }

    const db = req.db;
    const [rows] = await db.query(
      `SELECT 
        lr.id,
        lr.start_date,
        lr.end_date,
        lr.total_days,
        lr.reason,
        lr.status,
        lr.submitted_at,
        lr.reviewed_at,
        lr.review_notes,
        reviewer.name as reviewer_name
      FROM leave_requests lr
      LEFT JOIN users reviewer ON lr.reviewed_by = reviewer.id
      WHERE lr.employee_id = ?
      ORDER BY lr.submitted_at DESC`,
      [targetEmployeeId]
    );

    res.json(rows);
  } catch (error) {
    console.error('Error fetching leave history:', error);
    res.status(500).json({ error: 'Failed to fetch leave history' });
  }
});

