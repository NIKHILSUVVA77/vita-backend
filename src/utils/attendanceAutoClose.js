/**
 * Utility functions for auto-closing OPEN attendance records
 */

/**
 * Parse shift timing string (e.g., "14:00 - 22:00") and return end time
 * @param {string} shiftTiming - Shift timing string in format "HH:MM - HH:MM"
 * @param {Date} baseDate - Base date to set the time on (defaults to today)
 * @returns {Date} - End time as Date object
 */
export function parseShiftEndTime(shiftTiming, baseDate = null) {
  const defaultEndTime = '22:00'; // Default to 10 PM
  let endTimeStr = defaultEndTime;
  
  if (shiftTiming && typeof shiftTiming === 'string') {
    const parts = shiftTiming.split('-').map(s => s.trim());
    if (parts.length >= 2) {
      endTimeStr = parts[1]; // Get the end time
    }
  }
  
  const [hours, minutes] = endTimeStr.split(':').map(Number);
  const date = baseDate ? new Date(baseDate) : new Date();
  date.setHours(hours || 22, minutes || 0, 0, 0);
  return date;
}

/**
 * Auto-close OPEN attendance records after shift end
 * @param {object} db - Database connection pool
 */
export async function autoCloseOpenAttendance(db) {
  try {
    const today = new Date().toISOString().slice(0, 10);
    const now = new Date();
    
    // Find all users with OPEN attendance records (clock-in without clock-out)
    const [openRecords] = await db.query(
      `SELECT DISTINCT a.user_id, a.date, a.timestamp as clock_in_time, u.shift_timing
       FROM attendance a
       JOIN users u ON a.user_id = u.id
       WHERE a.date = ?
         AND a.action = 'clock-in'
         AND NOT EXISTS (
           SELECT 1 FROM attendance a2
           WHERE a2.user_id = a.user_id
             AND a2.date = a.date
             AND a2.action = 'clock-out'
             AND a2.timestamp > a.timestamp
         )
       ORDER BY a.timestamp DESC`,
      [today]
    );
    
    if (!openRecords || openRecords.length === 0) {
      return { closed: 0, message: 'No OPEN records found' };
    }
    
    let closedCount = 0;
    
    for (const record of openRecords) {
      const recordDate = new Date(record.date);
      const shiftEndTime = parseShiftEndTime(record.shift_timing, recordDate);
      const clockInTime = new Date(record.clock_in_time);
      
      // Check if current time is past shift end time
      if (now >= shiftEndTime) {
        // Calculate working hours from clock-in to shift end
        const diffMs = shiftEndTime - clockInTime;
        const diffHours = diffMs / (1000 * 60 * 60);
        const diffMinutes = Math.floor(diffMs / (1000 * 60));
        
        // Insert auto clock-out record
        await db.query(
          `INSERT INTO attendance (
            user_id, date, action, timestamp, 
            total_working_hours, total_worked_minutes, status
          ) VALUES (?, ?, 'clock-out', ?, ?, ?, 'auto-closed')`,
          [record.user_id, record.date, shiftEndTime, diffHours, diffMinutes]
        );
        
        closedCount++;
        console.log(`Auto-closed attendance for user ${record.user_id} on ${record.date}`);
      }
    }
    
    return { closed: closedCount, message: `Auto-closed ${closedCount} OPEN record(s)` };
  } catch (err) {
    console.error('Error in autoCloseOpenAttendance:', err);
    throw err;
  }
}

