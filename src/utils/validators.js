import { z } from 'zod';

export const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
  expectedRole: z.enum(['user', 'manager', 'admin']).optional() // Optional role validation
});

export const registerSchema = z.object({
  firstName: z.string().min(2, 'First name must be at least 2 characters'), // Allows letters, numbers, and all characters
  lastName: z.string().min(2, 'Last name must be at least 2 characters'), // Allows letters, numbers, and all characters
  email: z.string().email('Invalid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
  phone: z.string().length(10, 'Phone number must be exactly 10 digits'),
  designation: z.string().min(1, 'Designation is required'),
  department: z.string().min(1, 'Department is required'),
  employeeId: z.string().optional().nullable(),
  attendanceSettings: z.object({
    workType: z.enum(['Office', 'Remote', 'Hybrid']),
    shiftTiming: z.string().min(1, 'Shift timing is required'),
    breakPolicy: z.string().optional().nullable()
  }),
  profile_photo: z.string().optional().nullable(),
  role: z.enum(['user', 'team_lead', 'teamleader', 'manager', 'cfo', 'ceo', 'admin']).default('user')
});

// Profile update schema allows optional profile fields including image
export const updateProfileSchema = z.object({
  firstName: z.string().min(2).optional(), // Allows letters, numbers, and all characters
  lastName: z.string().min(2).optional(), // Allows letters, numbers, and all characters
  name: z.union([z.string().min(2), z.literal('')]).optional(), // Keep for backward compatibility
  phone: z.string().optional().nullable(),
  designation: z.string().optional().nullable(),
  department: z.string().optional().nullable(),
  employeeId: z.string().optional().nullable(),
  attendanceSettings: z.object({
    workType: z.enum(['Office', 'Remote', 'Hybrid']).optional(),
    shiftTiming: z.string().optional(),
    breakPolicy: z.string().optional()
  }).optional().nullable(),
  profile_photo: z.string().optional().nullable()
});

export const attendanceSchema = z.object({
  action: z.enum(['clock-in', 'clock-out']),
  timestamp: z.string().datetime().optional(),
  location: z.string().optional().nullable(),
  latitude: z.number().optional().nullable(),
  longitude: z.number().optional().nullable()
});

export const breakSchema = z.object({
  type: z.enum(['snack', 'tea', 'meal', 'other']),
  start: z.string().datetime(),
  end: z.string().datetime()
});

export const hourlyActivitySchema = z.object({
  date: z.string(),
  hour_slot: z.number().int().min(14).max(22),
  description: z.string().min(2),
  tags: z.array(z.string()).optional(),
  productivity_score: z.number().min(0).max(100).optional()
});

export const taskSchema = z.object({
  title: z.string().min(1, 'Title is required'),
  description: z.string().optional(),
  project_id: z.number().optional().nullable(),
  assignee_id: z.number().optional().nullable(),
  status: z.string().optional(),
  priority: z.string().optional(),
  due_date: z.string().optional().nullable()
});

