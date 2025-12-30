import express from 'express';
import { requireAuth } from '../middleware/auth.js';
import { z } from 'zod';

export const holidaysRouter = express.Router();

// Validation schema for holiday
const holidaySchema = z.object({
  holiday_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Invalid date format. Use YYYY-MM-DD'),
  holiday_name: z.string().min(1, 'Holiday name is required').max(255, 'Holiday name too long'),
  description: z.string().optional().nullable()
});

// GET /holidays - Get all holidays (with optional filters)
holidaysRouter.get('/', requireAuth(), async (req, res) => {
  try {
    const { year, month, start_date, end_date } = req.query;
    const db = req.db;
    
    // Use DATE_FORMAT to ensure holiday_date is always returned as YYYY-MM-DD string
    let query = `SELECT h.id, h.holiday_name, h.description, h.created_by, h.created_at, h.updated_at,
                  DATE_FORMAT(h.holiday_date, '%Y-%m-%d') as holiday_date,
                  u.name as created_by_name 
                  FROM holidays h LEFT JOIN users u ON h.created_by = u.id WHERE 1=1`;
    const params = [];

    // Filter by year
    if (year) {
      query += ' AND YEAR(holiday_date) = ?';
      params.push(year);
    }

    // Filter by month
    if (month) {
      query += ' AND MONTH(holiday_date) = ?';
      params.push(month);
    }

    // Filter by date range
    if (start_date) {
      query += ' AND holiday_date >= ?';
      params.push(start_date);
    }
    if (end_date) {
      query += ' AND holiday_date <= ?';
      params.push(end_date);
    }

    query += ' ORDER BY holiday_date ASC';

    const [rows] = await db.query(query, params);
    
    // holiday_date is already formatted as YYYY-MM-DD by DATE_FORMAT in SQL
    // Just ensure it's a string (should already be from DATE_FORMAT)
    const normalizedRows = rows.map(row => ({
      ...row,
      holiday_date: String(row.holiday_date).trim()
    }));
    
    res.json(normalizedRows);
  } catch (error) {
    console.error('Error fetching holidays:', error);
    res.status(500).json({ error: 'Failed to fetch holidays' });
  }
});

// GET /holidays/:id - Get a specific holiday
holidaysRouter.get('/:id', requireAuth(), async (req, res) => {
  try {
    const holidayId = parseInt(req.params.id);
    const db = req.db;
    
    // Use DATE_FORMAT to ensure holiday_date is always returned as YYYY-MM-DD string
    const [rows] = await db.query(
      `SELECT h.id, h.holiday_name, h.description, h.created_by, h.created_at, h.updated_at,
       DATE_FORMAT(h.holiday_date, '%Y-%m-%d') as holiday_date,
       u.name as created_by_name 
       FROM holidays h LEFT JOIN users u ON h.created_by = u.id WHERE h.id = ?`,
      [holidayId]
    );

    if (rows.length === 0) {
      return res.status(404).json({ error: 'Holiday not found' });
    }

    // holiday_date is already formatted as YYYY-MM-DD by DATE_FORMAT in SQL
    const holiday = rows[0];
    holiday.holiday_date = String(holiday.holiday_date).trim();

    res.json(holiday);
  } catch (error) {
    console.error('Error fetching holiday:', error);
    res.status(500).json({ error: 'Failed to fetch holiday' });
  }
});

// POST /holidays - Create a new holiday (managers only)
holidaysRouter.post('/', requireAuth(), async (req, res) => {
  try {
    if (req.user.role !== 'manager' && req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Only managers can create holidays' });
    }

    const validated = holidaySchema.parse(req.body);
    const { holiday_date, holiday_name, description } = validated;
    const db = req.db;

    // Check for duplicate holiday on the same date
    const [existing] = await db.query(
      'SELECT id FROM holidays WHERE holiday_date = ?',
      [holiday_date]
    );

    if (existing.length > 0) {
      return res.status(400).json({ error: 'A holiday already exists on this date' });
    }

    // Insert holiday
    const [result] = await db.query(
      `INSERT INTO holidays (holiday_date, holiday_name, description, created_by) 
       VALUES (?, ?, ?, ?)`,
      [holiday_date, holiday_name, description || null, req.user.id]
    );

    res.status(201).json({
      message: 'Holiday created successfully',
      holiday: {
        id: result.insertId,
        holiday_date,
        holiday_name,
        description,
        created_by: req.user.id
      }
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ error: error.errors[0].message });
    }
    console.error('Error creating holiday:', error);
    res.status(500).json({ error: 'Failed to create holiday' });
  }
});

// PUT /holidays/:id - Update a holiday (managers only)
holidaysRouter.put('/:id', requireAuth(), async (req, res) => {
  try {
    if (req.user.role !== 'manager' && req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Only managers can update holidays' });
    }

    const holidayId = parseInt(req.params.id);
    const validated = holidaySchema.parse(req.body);
    const { holiday_date, holiday_name, description } = validated;
    const db = req.db;

    // Check if holiday exists
    const [existing] = await db.query('SELECT * FROM holidays WHERE id = ?', [holidayId]);
    if (existing.length === 0) {
      return res.status(404).json({ error: 'Holiday not found' });
    }

    // Check for duplicate holiday on the same date (excluding current holiday)
    const [duplicate] = await db.query(
      'SELECT id FROM holidays WHERE holiday_date = ? AND id != ?',
      [holiday_date, holidayId]
    );

    if (duplicate.length > 0) {
      return res.status(400).json({ error: 'A holiday already exists on this date' });
    }

    // Update holiday
    await db.query(
      `UPDATE holidays 
       SET holiday_date = ?, holiday_name = ?, description = ?, updated_at = NOW()
       WHERE id = ?`,
      [holiday_date, holiday_name, description || null, holidayId]
    );

    res.json({
      message: 'Holiday updated successfully',
      holiday: {
        id: holidayId,
        holiday_date,
        holiday_name,
        description
      }
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ error: error.errors[0].message });
    }
    console.error('Error updating holiday:', error);
    res.status(500).json({ error: 'Failed to update holiday' });
  }
});

// DELETE /holidays/:id - Delete a holiday (managers only)
holidaysRouter.delete('/:id', requireAuth(), async (req, res) => {
  try {
    if (req.user.role !== 'manager' && req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Only managers can delete holidays' });
    }

    const holidayId = parseInt(req.params.id);
    const db = req.db;

    // Check if holiday exists
    const [existing] = await db.query('SELECT * FROM holidays WHERE id = ?', [holidayId]);
    if (existing.length === 0) {
      return res.status(404).json({ error: 'Holiday not found' });
    }

    // Delete holiday
    await db.query('DELETE FROM holidays WHERE id = ?', [holidayId]);

    res.json({ message: 'Holiday deleted successfully' });
  } catch (error) {
    console.error('Error deleting holiday:', error);
    res.status(500).json({ error: 'Failed to delete holiday' });
  }
});


