import { Request, Response, NextFunction } from 'express';
import { HttpError } from '../helpers/httpError.js';

const describe = (err: any) => {
  if (err instanceof HttpError)
    return { status: err.status, message: err.message };
  // body-parser errors (broken JSON, body too large) carry a 4xx status.
  if (err?.expose && err.status < 500)
    return { status: err.status as number, message: 'Invalid request' };

  console.error(err);
  return {
    status: 500,
    message: 'Something went wrong. Please try again.',
  };
};

export const errorHandler = (
  err: any,
  _req: Request,
  res: Response,
  next: NextFunction,
) => {
  const { status, message } = describe(err);
  // A live response has started, so its status code can't change any more.
  if (res.headersSent && res.locals.isLive)
    return res.end(`${JSON.stringify({ type: 'error', message })}\n`);
  if (res.headersSent) return next(err);
  return res.status(status).json({ message });
};
