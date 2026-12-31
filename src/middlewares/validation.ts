import { z } from 'zod';
import { Request, Response, NextFunction } from 'express';

export function validate(schema: z.ZodType) {
  return (req: Request, res: Response, next: NextFunction) => {
    const result = schema.safeParse(req.body);
    if (result.success) return next();
    return res
      .status(400)
      .json({ message: result.error.issues[0]?.message ?? 'Invalid input' });
  };
}
