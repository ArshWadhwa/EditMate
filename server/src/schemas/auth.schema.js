/**
 * Zod validation schemas for authentication request payloads.
 */

import { z } from 'zod';

export const registerSchema = z
  .object({
    name: z.string().trim().min(1, 'Name is required').max(60, 'Name must be 60 characters or fewer'),
    email: z.string().trim().email('Enter a valid email address').max(120),
    password: z.string().min(8, 'Password must be at least 8 characters').max(128),
    rememberMe: z.boolean().optional().default(false),
  })
  .strict();

export const loginSchema = z
  .object({
    email: z.string().trim().email('Enter a valid email address').max(120),
    password: z.string().min(1, 'Password is required').max(128),
    rememberMe: z.boolean().optional().default(false),
  })
  .strict();

export const googleAuthSchema = z
  .object({
    credential: z.string().min(1, 'Google credential is required'),
    rememberMe: z.boolean().optional().default(false),
  })
  .strict();
