/**
 * Authentication validation schemas using Zod
 */

import { z } from 'zod';

/**
 * Register user schema
 */
export const RegisterSchema = z.object({
  email: z.string().email('Invalid email address'),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(100, 'Password must be less than 100 characters'),
  role: z.enum(['CUSTOMER', 'ADMIN']).optional(),
});

/**
 * Login schema
 */
export const LoginSchema = z.object({
  email: z.string().email('Invalid email address'),
  password: z.string().min(1, 'Password is required'),
});
