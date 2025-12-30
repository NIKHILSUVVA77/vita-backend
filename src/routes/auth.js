import express from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { loginSchema, registerSchema } from '../utils/validators.js';

export const authRouter = express.Router();

import { requireAuth } from '../middleware/auth.js';
import { updateProfileSchema } from '../utils/validators.js';

// Update profile endpoint
authRouter.put('/profile', requireAuth(), async (req, res) => {
  try {
    const parsed = updateProfileSchema.safeParse(req.body);
    if (!parsed.success) {
      console.error('Profile update validation failed:', parsed.error.flatten());
      return res.status(400).json({ error: parsed.error.flatten() });
    }

  const db = req.db;
  const userId = req.user?.id;
  if (!userId) return res.status(401).json({ error: 'Unauthorized' });

  const fields = parsed.data;
  const updates = [];
  const params = [];
  
  // Get current user data to handle partial updates
  const [currentUserRows] = await db.query('SELECT first_name, last_name, name FROM users WHERE id = ?', [userId]);
  const currentUser = currentUserRows[0];
  
  // Handle first_name and last_name updates
  let newFirstName = currentUser?.first_name || '';
  let newLastName = currentUser?.last_name || '';
  
  if (fields.firstName !== undefined && fields.firstName !== '') {
    newFirstName = fields.firstName;
    updates.push('first_name = ?');
    params.push(fields.firstName);
  }
  if (fields.lastName !== undefined && fields.lastName !== '') {
    newLastName = fields.lastName;
    updates.push('last_name = ?');
    params.push(fields.lastName);
  }
  
  // If first_name or last_name is updated, also update the full name
  if ((fields.firstName !== undefined && fields.firstName !== '') || 
      (fields.lastName !== undefined && fields.lastName !== '')) {
    const newFullName = `${newFirstName} ${newLastName}`.trim();
    updates.push('name = ?');
    params.push(newFullName);
  }
  
  // Only update name if it's provided and not empty (for backward compatibility)
  if (fields.name !== undefined && fields.name !== '') { 
    updates.push('name = ?'); 
    params.push(fields.name); 
  }
  if (fields.phone !== undefined) { updates.push('phone = ?'); params.push(fields.phone); }
  if (fields.designation !== undefined) { updates.push('designation = ?'); params.push(fields.designation); }
  if (fields.department !== undefined) { updates.push('department = ?'); params.push(fields.department); }
  if (fields.employeeId !== undefined) { updates.push('employee_id = ?'); params.push(fields.employeeId); }
  if (fields.attendanceSettings) {
    if (fields.attendanceSettings.workType !== undefined) { updates.push('work_type = ?'); params.push(fields.attendanceSettings.workType); }
    if (fields.attendanceSettings.shiftTiming !== undefined) { updates.push('shift_timing = ?'); params.push(fields.attendanceSettings.shiftTiming); }
    if (fields.attendanceSettings.breakPolicy !== undefined) { updates.push('break_policy = ?'); params.push(fields.attendanceSettings.breakPolicy); }
  }
  // Always allow profile_photo update, even if null (to clear it)
  if (fields.profile_photo !== undefined) { 
    updates.push('profile_photo = ?'); 
    params.push(fields.profile_photo || null); 
  }

  if (updates.length === 0) return res.status(400).json({ error: 'No fields to update' });

  params.push(userId);
  const sql = `UPDATE users SET ${updates.join(', ')} WHERE id = ?`;
  await db.query(sql, params);

    const [rows] = await db.query('SELECT id, name, first_name, last_name, email, phone, designation, department, employee_id, work_type, shift_timing, break_policy, profile_photo, role FROM users WHERE id = ?', [userId]);
    const user = rows[0];
    console.log('Profile updated successfully for user:', user.id);
    return res.json({ user });
  } catch (err) {
    console.error('Profile update error:', err);
    return res.status(500).json({ error: err.message || 'Failed to update profile' });
  }
});

authRouter.post('/register', async (req, res) => {
  try {
    const parsed = registerSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.flatten() });
    }

    const {
      firstName,
      lastName,
      email,
      password,
      phone,
      designation,
      department,
      employeeId,
      attendanceSettings,
      profile_photo,
      role
    } = parsed.data;
    const db = req.db;

  const [existing] = await db.query('SELECT id FROM users WHERE email = ?', [email]);
  if (existing.length) return res.status(409).json({ error: 'Email already registered' });

  const hashed = await bcrypt.hash(password, 10);
  
  // Auto-generate Employee ID starting from 1
  let generatedEmployeeId;
  if (!employeeId) {
    // Get all numeric employee_ids for this role and find the first available ID
    const [allIds] = await db.query(
      `SELECT CAST(employee_id AS UNSIGNED) as emp_id 
       FROM users 
       WHERE role = ? 
       AND employee_id IS NOT NULL 
       AND employee_id != '' 
       AND employee_id REGEXP '^[0-9]+$'
       ORDER BY CAST(employee_id AS UNSIGNED)`,
      [role]
    );
    
    // Find first available ID starting from 1
    let candidateId = 1;
    for (const row of allIds) {
      if (row.emp_id === candidateId) {
        candidateId++;
      } else {
        // Found a gap, use this ID
        break;
      }
    }
    
    generatedEmployeeId = candidateId.toString();
    console.log(`Initial employee_id generation for role ${role}: found ${allIds.length} existing IDs, starting with ${generatedEmployeeId}`);
  } else {
    generatedEmployeeId = employeeId;
  }
  
  const workType = attendanceSettings?.workType || 'Office';
  const shiftTiming = attendanceSettings?.shiftTiming || '14:00 - 22:00';
  const breakPolicy = attendanceSettings?.breakPolicy || null;

  // Compute full name for backward compatibility
  const fullName = `${firstName} ${lastName}`.trim();

  // Retry logic to handle duplicate employee_id (race condition)
  let result = null;
  let attempts = 0;
  const maxAttempts = 50; // Increased to handle more concurrent registrations
  let insertSuccessful = false;
  
  while (attempts < maxAttempts && !insertSuccessful) {
    try {
      console.log(`Loop iteration ${attempts + 1}/${maxAttempts}: employeeId=${employeeId}, generatedEmployeeId=${generatedEmployeeId}, role=${role}`);
      
      // Check if employee_id already exists FOR THIS ROLE (only if not provided by user)
      if (!employeeId) {
        const [existingId] = await db.query('SELECT id FROM users WHERE employee_id = ? AND role = ?', [generatedEmployeeId, role]);
        console.log(`Checking for existing employee_id ${generatedEmployeeId} with role ${role}: found ${existingId.length} matches`);
        if (existingId.length > 0) {
          // ID exists for this role, generate next one
          const currentNum = parseInt(generatedEmployeeId) || 0;
          generatedEmployeeId = (currentNum + 1).toString();
          attempts++;
          console.log(`Employee ID already exists for role ${role}, trying next ID: ${generatedEmployeeId}, attempts now: ${attempts}`);
          if (attempts >= maxAttempts) {
            console.error('Exhausted all attempts finding unique employee_id for role:', role);
            throw new Error(`Failed to generate unique employee ID for ${role} after 10 attempts`);
          }
          continue;
        }
      }

      console.log(`Attempt ${attempts + 1}: About to INSERT user with employee_id: ${generatedEmployeeId}, role: ${role}, email: ${email}`);
      
      try {
        [result] = await db.query(
          `INSERT INTO users (
            name, first_name, last_name, email, hashed_pw, role, status, phone, designation, department,
            employee_id, work_type, shift_timing, break_policy, profile_photo
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            fullName,
            firstName,
            lastName,
            email,
            hashed,
            role,
            'offline',
            phone || null,
            designation || null,
            department || null,
            generatedEmployeeId,
            workType,
            shiftTiming,
            breakPolicy,
            profile_photo || null
          ]
        );
        
        console.log('Registration INSERT completed. Result type:', typeof result, 'Result:', result);
        console.log('Registration INSERT insertId:', result?.insertId);
        console.log('Registration INSERT affectedRows:', result?.affectedRows);
        
        // Verify result was set correctly
        if (!result) {
          console.error('INSERT query returned null/undefined result');
          attempts++;
          continue; // Retry
        }
        
        if (!result.insertId) {
          console.error('INSERT query result missing insertId. Result:', JSON.stringify(result, null, 2));
          attempts++;
          continue; // Retry
        }
        
        console.log('Registration successful! User ID:', result.insertId);
        insertSuccessful = true;
        break; // Success, exit loop
      } catch (insertErr) {
        console.error('INSERT query threw an error:', insertErr);
        console.error('INSERT error code:', insertErr.code);
        console.error('INSERT error message:', insertErr.message);
        console.error('INSERT SQL message:', insertErr.sqlMessage);
        // Re-throw to be caught by outer catch
        throw insertErr;
      }
    } catch (err) {
      console.error('Error caught in while loop:', err);
      console.error('Error code:', err.code);
      console.error('Error message:', err.message);
      console.error('SQL message:', err.sqlMessage);
      
      // Handle duplicate employee_id error
      if (err.code === 'ER_DUP_ENTRY' && err.sqlMessage?.includes('employee_id') && !employeeId) {
        attempts++;
        // Generate next employee_id
        const currentNum = parseInt(generatedEmployeeId) || 0;
        generatedEmployeeId = (currentNum + 1).toString();
        console.log(`Duplicate employee_id error, trying next ID: ${generatedEmployeeId}`);
        if (attempts >= maxAttempts) {
          return res.status(500).json({ error: 'Failed to generate unique employee ID. Please try again.' });
        }
        continue; // Retry with new ID
      }
      
      // Handle duplicate email error
      if (err.code === 'ER_DUP_ENTRY' && err.sqlMessage?.includes('email')) {
        console.error('Duplicate email error - email already registered');
        return res.status(409).json({ error: 'Email already registered' });
      }
      
      // Other errors, log and throw them to be caught by outer try-catch
      console.error('Registration error in while loop - rethrowing:', err);
      throw err;
    }
  }

  // Ensure result was set (should never happen, but safety check)
  if (!insertSuccessful || !result || !result.insertId) {
    console.error('Registration failed after while loop. insertSuccessful:', insertSuccessful, 'result:', result);
    console.error('Attempts used:', attempts, 'maxAttempts:', maxAttempts);
    return res.status(500).json({ 
      error: 'Failed to create user account after multiple attempts. Please try again or contact support.' 
    });
  }

  const userPayload = {
    id: result.insertId,
    role,
    name: fullName,
    firstName,
    lastName,
    email,
    phone,
    designation,
    department,
    employee_id: generatedEmployeeId,
    work_type: workType,
    shift_timing: shiftTiming,
    break_policy: breakPolicy
  };
  if (profile_photo) {
    userPayload.profile_photo = profile_photo;
    console.log('Registration: profile_photo included in payload, length:', profile_photo.length);
  }
    const token = jwt.sign({ id: result.insertId, role, name: fullName }, process.env.JWT_SECRET || 'secret', {
      expiresIn: '1h'
    });

    return res.status(201).json({ accessToken: token, user: userPayload });
  } catch (err) {
    console.error('Registration route error:', err);
    console.error('Error stack:', err.stack);
    return res.status(500).json({ 
      error: err.message || 'Failed to register user. Please check server logs for details.' 
    });
  }
});

authRouter.post('/login', async (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.flatten() });
  }

  const { email, password, expectedRole } = parsed.data;
  const db = req.db;
  const [rows] = await db.query('SELECT * FROM users WHERE email = ?', [email]);
  const user = rows[0];

  if (!user) return res.status(401).json({ error: 'Invalid credentials' });

  const valid = await bcrypt.compare(password, user.hashed_pw || '');
  if (!valid) return res.status(401).json({ error: 'Invalid credentials' });

  // Role validation: if expectedRole is provided, validate user's role matches
  if (expectedRole) {
    // For manager login page, only allow 'manager' or 'admin' roles
    if (expectedRole === 'manager') {
      if (user.role !== 'manager' && user.role !== 'admin') {
        return res.status(403).json({ error: 'Access denied. Manager account required.' });
      }
    }
    // For employee login page, only allow 'user' role
    else if (expectedRole === 'user') {
      if (user.role !== 'user') {
        return res.status(403).json({ error: 'Access denied. Employee account required.' });
      }
    }
  }

  const userPayload = {
    id: user.id,
    role: user.role,
    name: user.name,
    firstName: user.first_name || null,
    lastName: user.last_name || null,
    email: user.email,
    phone: user.phone,
    designation: user.designation,
    department: user.department,
    employee_id: user.employee_id,
    work_type: user.work_type,
    shift_timing: user.shift_timing,
    break_policy: user.break_policy
  };
  if (user.profile_photo) {
    userPayload.profile_photo = user.profile_photo;
    console.log('Login: profile_photo included in payload, length:', user.profile_photo.length);
  }
  const token = jwt.sign({ id: user.id, role: user.role, name: user.name }, process.env.JWT_SECRET || 'secret', {
    expiresIn: '1h'
  });

  return res.json({ accessToken: token, user: userPayload });
});

authRouter.post('/refresh', (req, res) =>
  res.status(501).json({ error: 'Refresh token flow not implemented yet' })
);

authRouter.post('/logout', (_req, res) => res.json({ ok: true }));

// Get all employees (for teamleaders/managers to assign tasks)
authRouter.get('/employees', requireAuth(['teamleader', 'manager', 'admin', 'cfo', 'ceo']), async (req, res) => {
  try {
    const db = req.db;
    const [rows] = await db.query(
      `SELECT id, name, first_name, last_name, email, employee_id, designation, department 
       FROM users 
       WHERE role = 'user' 
       ORDER BY name ASC`
    );
    return res.json(rows);
  } catch (err) {
    console.error('Error fetching employees:', err);
    return res.status(500).json({ error: 'Failed to fetch employees' });
  }
});

