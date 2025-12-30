import express from 'express';
import { attendanceSchema, breakSchema, hourlyActivitySchema } from '../utils/validators.js';
import { requireAuth } from '../middleware/auth.js';

export const attendanceRouter = express.Router();

attendanceRouter.post('/clock', requireAuth(), async (req, res) => {
  try {
    const parsed = attendanceSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.flatten() });
    }

    const { action, timestamp, location, latitude, longitude } = parsed.data;
    const ts = timestamp ? new Date(timestamp) : new Date();
    const db = req.db;
    const today = ts.toISOString().slice(0, 10);

    // Get the most recent attendance record for today
    const [recentRecords] = await db.query(
      `SELECT action, timestamp FROM attendance 
       WHERE user_id = ? AND date = ? 
       ORDER BY timestamp DESC LIMIT 1`,
      [req.user.id, today]
    );

    const lastAction = recentRecords[0]?.action;

    // Validation: Prevent clock-in if already clocked in without clocking out
    if (action === 'clock-in') {
      if (lastAction === 'clock-in') {
        return res.status(400).json({ 
          error: 'You are already clocked in. Please clock out first.' 
        });
      }
    }

    // Validation: Prevent clock-out without clock-in
    if (action === 'clock-out') {
      if (!lastAction || lastAction === 'clock-out') {
        return res.status(400).json({ 
          error: 'You must clock in before clocking out.' 
        });
      }
    }

    // Prepare location data
    const locationField = action === 'clock-in' ? 'clock_in_location' : 'clock_out_location';
    const locationValue = location || null;
    const latValue = action === 'clock-in' ? (latitude || null) : null;
    const lngValue = action === 'clock-in' ? (longitude || null) : null;

    // Insert attendance record
    await db.query(
      `INSERT INTO attendance (
        user_id, date, action, timestamp, 
        ${locationField}, latitude, longitude
      ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [req.user.id, today, action, ts, locationValue, latValue, lngValue]
    );

    // If clocking out, calculate total working hours
    if (action === 'clock-out' && lastAction === 'clock-in') {
      const clockInTime = new Date(recentRecords[0].timestamp);
      const clockOutTime = ts;
      const diffMs = clockOutTime - clockInTime;
      const diffHours = diffMs / (1000 * 60 * 60); // Convert to hours
      const diffMinutes = Math.floor(diffMs / (1000 * 60));

      // Update the clock-out record with working hours
      await db.query(
        `UPDATE attendance 
         SET total_working_hours = ?, total_worked_minutes = ?, clock_out_location = ?
         WHERE user_id = ? AND date = ? AND action = 'clock-out' 
         ORDER BY timestamp DESC LIMIT 1`,
        [diffHours, diffMinutes, locationValue, req.user.id, today]
      );
    }

    req.io.to(`presence:${req.user.id}`).emit('attendance', { action, timestamp: ts });
    return res.json({ ok: true, action, timestamp: ts, location: locationValue });
  } catch (err) {
    console.error('Clock action error:', err);
    return res.status(500).json({ error: err.message || 'Failed to process clock action' });
  }
});

attendanceRouter.post('/break', requireAuth(), async (req, res) => {
  const parsed = breakSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.flatten() });
  }

  const { type, start, end } = parsed.data;
  const db = req.db;
  await db.query(
    'INSERT INTO breaks (user_id, type, start_ts, end_ts) VALUES (?, ?, ?, ?)',
    [req.user.id, type, new Date(start), new Date(end)]
  );

  return res.json({ ok: true });
});

attendanceRouter.post('/hourly', requireAuth(), async (req, res) => {
  const parsed = hourlyActivitySchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.flatten() });
  }

  const payload = parsed.data;
  const db = req.db;
  await db.query(
    `INSERT INTO hourly_activity 
      (user_id, date, hour_slot, description, tags, productivity_score) 
      VALUES (?, ?, ?, ?, ?, ?)`,
    [
      req.user.id,
      payload.date,
      payload.hour_slot,
      payload.description,
      JSON.stringify(payload.tags || []),
      payload.productivity_score || null
    ]
  );

  return res.json({ ok: true });
});

attendanceRouter.get('/me', requireAuth(), async (req, res) => {
  const db = req.db;
  const [records] = await db.query(
    'SELECT * FROM attendance WHERE user_id = ? ORDER BY timestamp DESC LIMIT 100',
    [req.user.id]
  );
  return res.json(records);
});

// Return today's attendance summary (most recent clock-in and clock-out after it)
attendanceRouter.get('/today', requireAuth(), async (req, res) => {
  const db = req.db;
  const today = new Date().toISOString().slice(0, 10);
  const [rows] = await db.query(
    'SELECT action, timestamp FROM attendance WHERE user_id = ? AND date = ? ORDER BY timestamp ASC',
    [req.user.id, today]
  );

  if (!rows || rows.length === 0) {
    return res.json({ date: today, login_time: null, logout_time: null, records: [] });
  }

  // Find the most recent clock-in
  let loginTime = null;
  let loginIndex = -1;
  
  // Find the last clock-in (most recent)
  for (let i = rows.length - 1; i >= 0; i--) {
    if (rows[i].action === 'clock-in') {
      loginTime = new Date(rows[i].timestamp).toISOString();
      loginIndex = i;
      break;
    }
  }

  // Find clock-out that comes AFTER the most recent clock-in ONLY
  let logoutTime = null;
  if (loginIndex >= 0 && loginIndex < rows.length - 1) {
    // Only look for clock-out actions that come AFTER the most recent clock-in
    for (let i = loginIndex + 1; i < rows.length; i++) {
      if (rows[i].action === 'clock-out') {
        logoutTime = new Date(rows[i].timestamp).toISOString();
        break; // Take the first clock-out after the most recent clock-in
      }
    }
  }
  // If no clock-in found, or no clock-out after the most recent clock-in, logoutTime remains null
  // Determine if record is OPEN (clock-in without clock-out)
  const isOpen = loginTime && !logoutTime;

  return res.json({ 
    date: today, 
    login_time: loginTime, 
    logout_time: logoutTime, 
    status: isOpen ? 'OPEN' : (logoutTime ? 'CLOSED' : null),
    records: rows 
  });
});

attendanceRouter.get('/hourly/me', requireAuth(), async (req, res) => {
  const db = req.db;
  const [rows] = await db.query(
    'SELECT * FROM hourly_activity WHERE user_id = ? ORDER BY hour_slot ASC',
    [req.user.id]
  );
  return res.json(rows);
});

// Get employee's own attendance records with clock-in/out pairs
attendanceRouter.get('/records', requireAuth(), async (req, res) => {
  const { startDate, endDate } = req.query;
  const db = req.db;
  
  let query = `
    SELECT 
      a.date,
      a.id,
      a.action,
      a.timestamp,
      a.clock_in_location,
      a.clock_out_location,
      a.total_working_hours,
      a.total_worked_minutes,
      u.name as employee_name,
      u.employee_id,
      u.department
    FROM attendance a
    JOIN users u ON a.user_id = u.id
    WHERE a.user_id = ?
  `;
  const params = [req.user.id];

  if (startDate && endDate) {
    query += ' AND a.date BETWEEN ? AND ?';
    params.push(startDate, endDate);
  } else if (startDate) {
    query += ' AND a.date >= ?';
    params.push(startDate);
  } else if (endDate) {
    query += ' AND a.date <= ?';
    params.push(endDate);
  }

  query += ' ORDER BY a.date DESC, a.timestamp DESC LIMIT 200';

  const [rows] = await db.query(query, params);
  
  // Group by date and find most recent clock-in with clock-out after it
  const rawGrouped = {};
  
  // First, group all rows by date
  rows.forEach(row => {
    if (!rawGrouped[row.date]) {
      rawGrouped[row.date] = {
        date: row.date,
        employeeName: row.employee_name,
        employeeId: row.employee_id,
        department: row.department,
        records: []
      };
    }
    rawGrouped[row.date].records.push({
      action: row.action,
      timestamp: row.timestamp,
      clock_in_location: row.clock_in_location,
      clock_out_location: row.clock_out_location,
      total_working_hours: row.total_working_hours
    });
  });

  // Process each date group to find most recent clock-in and clock-out after it
  const grouped = {};
  Object.keys(rawGrouped).forEach(date => {
    const group = rawGrouped[date];
    const records = group.records.sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp));
    
    // Find the most recent clock-in
    let loginTime = null;
    let loginIndex = -1;
    let clockInLocation = null;
    
    for (let i = records.length - 1; i >= 0; i--) {
      if (records[i].action === 'clock-in') {
        loginTime = records[i].timestamp;
        clockInLocation = records[i].clock_in_location;
        loginIndex = i;
        break;
      }
    }

    // Find clock-out that comes AFTER the most recent clock-in
    let logoutTime = null;
    let clockOutLocation = null;
    let totalWorkingHours = null;
    
    if (loginIndex >= 0 && loginIndex < records.length - 1) {
      for (let i = loginIndex + 1; i < records.length; i++) {
        if (records[i].action === 'clock-out') {
          logoutTime = records[i].timestamp;
          clockOutLocation = records[i].clock_out_location;
          totalWorkingHours = records[i].total_working_hours;
          break; // Take the first clock-out after the most recent clock-in
        }
      }
    }

    // Determine if record is OPEN (clock-in without clock-out)
    const isOpen = loginTime && !logoutTime;
    
    grouped[date] = {
      date: group.date,
      clockIn: loginTime,
      clockOut: logoutTime,
      totalWorkingHours: totalWorkingHours,
      clockInLocation: clockInLocation,
      clockOutLocation: clockOutLocation,
      employeeName: group.employeeName,
      employeeId: group.employeeId,
      department: group.department,
      status: isOpen ? 'OPEN' : (logoutTime ? 'CLOSED' : null)
    };
  });

  return res.json(Object.values(grouped));
});

// Manager/TeamLeader dashboard: Get all employees' attendance with filtering
attendanceRouter.get('/dashboard', requireAuth(['teamleader', 'manager', 'admin', 'cfo', 'ceo']), async (req, res) => {
  const { date, employeeId, department, startDate, endDate } = req.query;
  const db = req.db;
  
  let query = `
    SELECT 
      a.date,
      a.id,
      a.action,
      a.timestamp,
      a.clock_in_location,
      a.clock_out_location,
      a.total_working_hours,
      a.total_worked_minutes,
      u.id as user_id,
      u.name as employee_name,
      u.first_name,
      u.last_name,
      COALESCE(u.employee_id, '') as employee_id,
      u.department,
      u.email
    FROM attendance a
    JOIN users u ON a.user_id = u.id
    WHERE u.role = 'user'
  `;
  const params = [];

  if (date) {
    query += ' AND a.date = ?';
    params.push(date);
  } else if (startDate && endDate) {
    query += ' AND a.date BETWEEN ? AND ?';
    params.push(startDate, endDate);
  } else if (startDate) {
    query += ' AND a.date >= ?';
    params.push(startDate);
  } else if (endDate) {
    query += ' AND a.date <= ?';
    params.push(endDate);
  }

  if (employeeId) {
    query += ' AND u.employee_id = ?';
    params.push(employeeId);
  }

  if (department) {
    query += ' AND u.department = ?';
    params.push(department);
  }

  query += ' ORDER BY a.date DESC, u.name ASC, a.timestamp DESC LIMIT 1000';

  const [rows] = await db.query(query, params);
  
  // Group by employee and date, then process each group to find most recent clock-in
  const grouped = {};
  
  // First, group all rows by employee and date
  const rawGrouped = {};
  rows.forEach(row => {
    const key = `${row.user_id}_${row.date}`;
    if (!rawGrouped[key]) {
      rawGrouped[key] = {
        userId: row.user_id,
        employeeId: row.employee_id || null,
        employeeName: row.employee_name || `${row.first_name || ''} ${row.last_name || ''}`.trim() || 'Unknown',
        email: row.email,
        department: row.department,
        date: row.date,
        records: []
      };
    }
    rawGrouped[key].records.push({
      action: row.action,
      timestamp: row.timestamp,
      clock_in_location: row.clock_in_location,
      clock_out_location: row.clock_out_location,
      total_working_hours: row.total_working_hours
    });
  });

  // Process each group to find most recent clock-in and clock-out after it
  Object.keys(rawGrouped).forEach(key => {
    const group = rawGrouped[key];
    const records = group.records.sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp));
    
    // Find the most recent clock-in
    let loginTime = null;
    let loginIndex = -1;
    let clockInLocation = null;
    
    for (let i = records.length - 1; i >= 0; i--) {
      if (records[i].action === 'clock-in') {
        loginTime = records[i].timestamp;
        clockInLocation = records[i].clock_in_location;
        loginIndex = i;
        break;
      }
    }

    // Find clock-out that comes AFTER the most recent clock-in
    let logoutTime = null;
    let clockOutLocation = null;
    let totalWorkingHours = null;
    
    if (loginIndex >= 0 && loginIndex < records.length - 1) {
      for (let i = loginIndex + 1; i < records.length; i++) {
        if (records[i].action === 'clock-out') {
          logoutTime = records[i].timestamp;
          clockOutLocation = records[i].clock_out_location;
          totalWorkingHours = records[i].total_working_hours;
          break; // Take the first clock-out after the most recent clock-in
        }
      }
    }

    // Determine if record is OPEN (clock-in without clock-out)
    const isOpen = loginTime && !logoutTime;
    
    grouped[key] = {
      userId: group.userId,
      employeeId: group.employeeId || null,
      employeeName: group.employeeName,
      email: group.email,
      department: group.department,
      date: group.date,
      clockIn: loginTime,
      clockOut: logoutTime,
      totalWorkingHours: totalWorkingHours,
      clockInLocation: clockInLocation,
      clockOutLocation: clockOutLocation,
      status: isOpen ? 'OPEN' : (logoutTime ? 'CLOSED' : null)
    };
  });

  return res.json(Object.values(grouped));
});

