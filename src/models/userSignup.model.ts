import { z } from 'zod';

export const userValidationSchema = z.object({
  userName: z.string().min(3),
  email: z.email('Invalid email'),
  password: z.string().min(8, 'Password must not be atleast 8 characters long'),
});
