import { z } from 'zod';

const name = (label) => z.string().trim().min(1, `${label} is required`);

export const createStaffSchema = z.object({
  first_name: name('First name'),
  last_name: name('Last name'),
  email: z.string().trim().email('Enter a valid email'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
  role: z.enum(['admin', 'staff']).default('staff'),
});

export const updateStaffSchema = z.object({
  first_name: name('First name'),
  last_name: name('Last name'),
  role: z.enum(['admin', 'staff']),
  is_active: z.boolean(),
});

export const resetPasswordSchema = z.object({
  password: z.string().min(8, 'Password must be at least 8 characters'),
});
