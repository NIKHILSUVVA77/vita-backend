import express from 'express';
import { requireAuth } from '../middleware/auth.js';

export const expendituresRouter = express.Router();

// Get expenditures (employees see only their own, managers see all)
expendituresRouter.get('/', requireAuth(), async (req, res) => {
  const db = req.db;
  const { employeeId } = req.query;
  
  const filters = [];
  const params = [];
  
  // Regular users can only see their own expenditures
  if (req.user.role === 'user') {
    filters.push('e.user_id = ?');
    params.push(req.user.id);
  } else if (employeeId) {
    // Managers/admins can filter by employee
    filters.push('e.user_id = ?');
    params.push(employeeId);
  }
  
  const whereClause = filters.length ? `WHERE ${filters.join(' AND ')}` : '';
  
  const [rows] = await db.query(
    `SELECT 
      e.*,
      u.name as employee_name,
      u.email as employee_email,
      u.employee_id as employee_emp_id,
      cleared_by_user.name as cleared_by_name
     FROM expenditures e
     LEFT JOIN users u ON e.user_id = u.id
     LEFT JOIN users cleared_by_user ON e.cleared_by = cleared_by_user.id
     ${whereClause}
     ORDER BY e.expense_date DESC, e.created_at DESC`,
    params
  );
  
  // Format the response
  const expenditures = rows.map(row => ({
    id: row.id,
    userId: row.user_id,
    employeeName: row.employee_name,
    employeeEmail: row.employee_email,
    employeeId: row.employee_emp_id,
    expenseDate: row.expense_date,
    description: row.description,
    price: parseFloat(row.price) || 0,
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    clearedAt: row.cleared_at,
    clearedBy: row.cleared_by,
    clearedByName: row.cleared_by_name
  }));
  
  return res.json(expenditures);
});

// Get expenditures grouped by employee (for teamleaders/managers)
expendituresRouter.get('/summary', requireAuth(['teamleader', 'manager', 'admin', 'cfo', 'ceo']), async (req, res) => {
  const db = req.db;
  
  const [rows] = await db.query(
    `SELECT 
      u.id as user_id,
      u.name as employee_name,
      u.email as employee_email,
      u.employee_id as employee_emp_id,
      COUNT(e.id) as total_count,
      SUM(CASE WHEN e.status = 'pending' THEN 1 ELSE 0 END) as pending_count,
      SUM(CASE WHEN e.status = 'cleared' THEN 1 ELSE 0 END) as cleared_count,
      SUM(e.price) as total_amount,
      SUM(CASE WHEN e.status = 'pending' THEN e.price ELSE 0 END) as pending_amount,
      SUM(CASE WHEN e.status = 'cleared' THEN e.price ELSE 0 END) as cleared_amount
     FROM users u
     LEFT JOIN expenditures e ON u.id = e.user_id
     WHERE u.role = 'user'
     GROUP BY u.id, u.name, u.email, u.employee_id
     HAVING total_count > 0
     ORDER BY pending_amount DESC, u.name ASC`
  );
  
  // Format the response
  const summary = rows.map(row => ({
    userId: row.user_id,
    employeeName: row.employee_name,
    employeeEmail: row.employee_email,
    employeeId: row.employee_emp_id,
    totalCount: parseInt(row.total_count) || 0,
    pendingCount: parseInt(row.pending_count) || 0,
    clearedCount: parseInt(row.cleared_count) || 0,
    totalAmount: parseFloat(row.total_amount) || 0,
    pendingAmount: parseFloat(row.pending_amount) || 0,
    clearedAmount: parseFloat(row.cleared_amount) || 0
  }));
  
  return res.json(summary);
});

// Create a new expenditure (employees only)
expendituresRouter.post('/', requireAuth(), async (req, res) => {
  const db = req.db;
  const { expenseDate, description, price } = req.body;
  
  // Validation
  if (!expenseDate || !description || price === undefined || price === null) {
    return res.status(400).json({ error: 'Missing required fields: expenseDate, description, and price' });
  }
  
  const priceValue = parseFloat(price);
  if (isNaN(priceValue) || priceValue < 0) {
    return res.status(400).json({ error: 'Price must be a valid positive number' });
  }
  
  if (!description.trim()) {
    return res.status(400).json({ error: 'Description cannot be empty' });
  }
  
  try {
    const [result] = await db.query(
      `INSERT INTO expenditures (user_id, expense_date, description, price, status)
       VALUES (?, ?, ?, ?, 'pending')`,
      [
        req.user.id,
        expenseDate,
        description.trim(),
        priceValue
      ]
    );
    
    // Fetch the created expenditure
    const [newExpenditure] = await db.query(
      `SELECT 
        e.*,
        u.name as employee_name,
        u.email as employee_email
       FROM expenditures e
       LEFT JOIN users u ON e.user_id = u.id
       WHERE e.id = ?`,
      [result.insertId]
    );
    
    const expenditure = newExpenditure[0];
    
    return res.status(201).json({
      id: expenditure.id,
      userId: expenditure.user_id,
      employeeName: expenditure.employee_name,
      employeeEmail: expenditure.employee_email,
      expenseDate: expenditure.expense_date,
      description: expenditure.description,
      price: parseFloat(expenditure.price),
      status: expenditure.status,
      createdAt: expenditure.created_at,
      message: 'Expenditure created successfully'
    });
  } catch (err) {
    console.error('Error creating expenditure:', err);
    return res.status(500).json({ error: err.message || 'Failed to create expenditure' });
  }
});

// Update an expenditure (employees can only update their own pending expenditures)
expendituresRouter.patch('/:id', requireAuth(), async (req, res) => {
  const db = req.db;
  const expenditureId = parseInt(req.params.id);
  
  // Check if expenditure exists
  const [expenditureRows] = await db.query('SELECT * FROM expenditures WHERE id = ?', [expenditureId]);
  if (expenditureRows.length === 0) {
    return res.status(404).json({ error: 'Expenditure not found' });
  }
  
  const expenditure = expenditureRows[0];
  
  // Regular users can only update their own expenditures
  if (req.user.role === 'user') {
    if (expenditure.user_id !== req.user.id) {
      return res.status(403).json({ error: 'You can only update your own expenditures' });
    }
    
    // Employees can only update pending expenditures
    if (expenditure.status !== 'pending') {
      return res.status(403).json({ error: 'You can only update pending expenditures' });
    }
  } else {
    // Managers cannot edit expenditures (read-only)
    return res.status(403).json({ error: 'Managers cannot edit expenditures' });
  }
  
  const fields = ['expense_date', 'description', 'price'];
  const updates = [];
  const params = [];
  
  fields.forEach((field) => {
    if (req.body[field] !== undefined) {
      if (field === 'price') {
        const priceValue = parseFloat(req.body[field]);
        if (isNaN(priceValue) || priceValue < 0) {
          return res.status(400).json({ error: 'Price must be a valid positive number' });
        }
        updates.push(`${field} = ?`);
        params.push(priceValue);
      } else if (field === 'description') {
        if (!req.body[field].trim()) {
          return res.status(400).json({ error: 'Description cannot be empty' });
        }
        updates.push(`${field} = ?`);
        params.push(req.body[field].trim());
      } else {
        updates.push(`${field} = ?`);
        params.push(req.body[field]);
      }
    }
  });
  
  if (!updates.length) {
    return res.status(400).json({ error: 'No fields to update' });
  }
  
  params.push(expenditureId);
  
  await db.query(`UPDATE expenditures SET ${updates.join(', ')} WHERE id = ?`, params);
  
  return res.json({ ok: true, message: 'Expenditure updated successfully' });
});

// Clear an expenditure (teamleaders/managers only)
expendituresRouter.patch('/:id/clear', requireAuth(['teamleader', 'manager', 'admin', 'cfo', 'ceo']), async (req, res) => {
  const db = req.db;
  const expenditureId = parseInt(req.params.id);
  
  // Check if expenditure exists
  const [expenditureRows] = await db.query('SELECT * FROM expenditures WHERE id = ?', [expenditureId]);
  if (expenditureRows.length === 0) {
    return res.status(404).json({ error: 'Expenditure not found' });
  }
  
  const expenditure = expenditureRows[0];
  
  // Only clear pending expenditures
  if (expenditure.status === 'cleared') {
    return res.status(400).json({ error: 'Expenditure is already cleared' });
  }
  
  // Update status to cleared
  await db.query(
    `UPDATE expenditures 
     SET status = 'cleared', cleared_at = NOW(), cleared_by = ?
     WHERE id = ?`,
    [req.user.id, expenditureId]
  );
  
  return res.json({ ok: true, message: 'Expenditure cleared successfully' });
});

// Delete an expenditure (employees can only delete their own pending expenditures)
expendituresRouter.delete('/:id', requireAuth(), async (req, res) => {
  const db = req.db;
  const expenditureId = parseInt(req.params.id);
  
  // Check if expenditure exists
  const [expenditureRows] = await db.query('SELECT * FROM expenditures WHERE id = ?', [expenditureId]);
  if (expenditureRows.length === 0) {
    return res.status(404).json({ error: 'Expenditure not found' });
  }
  
  const expenditure = expenditureRows[0];
  
  // Regular users can only delete their own expenditures
  if (req.user.role === 'user') {
    if (expenditure.user_id !== req.user.id) {
      return res.status(403).json({ error: 'You can only delete your own expenditures' });
    }
    
    // Employees can only delete pending expenditures
    if (expenditure.status !== 'pending') {
      return res.status(403).json({ error: 'You can only delete pending expenditures' });
    }
  } else {
    // Managers cannot delete expenditures
    return res.status(403).json({ error: 'Managers cannot delete expenditures' });
  }
  
  await db.query('DELETE FROM expenditures WHERE id = ?', [expenditureId]);
  
  return res.json({ ok: true, message: 'Expenditure deleted successfully' });
});

