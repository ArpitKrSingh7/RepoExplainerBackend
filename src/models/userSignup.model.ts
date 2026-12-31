import { z } from 'zod';

const email = z
  .string('Email is required')
  .trim()
  .pipe(z.email('Please enter a valid email'));

export const signupSchema = z.object({
  userName: z.string('Name is required').trim().min(1, 'Name is required'),
  email,
  password: z
    .string('Password is required')
    .min(8, 'Password must be at least 8 characters long'),
});

export const loginSchema = z.object({
  email,
  password: z.string('Password is required').min(1, 'Password is required'),
});
