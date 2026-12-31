import type { NextFunction, Request, Response } from 'express';
import mongoose from 'mongoose';
import config from './config/config.js';
import { HttpError } from './helpers/httpError.js';

let connection: Promise<unknown> | undefined;

/** Connects once. After a failure, the next call tries again. */
export const connectMongoDB = () => {
  connection ??= mongoose
    .connect(config.mongoDBURL, { serverSelectionTimeoutMS: 8000 })
    .then(() => console.log('MongoDB connected'))
    .catch((error) => {
      connection = undefined;
      throw error;
    });
  return connection;
};

/**
 * Makes a request wait for the database. Vercel pauses the server between
 * requests, so a connection opened in the background may never finish.
 */
export const requireMongoDB = async (
  _req: Request,
  _res: Response,
  next: NextFunction,
) => {
  try {
    await connectMongoDB().catch(connectMongoDB);
  } catch (error) {
    console.error('MongoDB connection failed:', (error as Error).message);
    throw new HttpError(
      503,
      "The database isn't responding. Please try again in a moment.",
    );
  }
  next();
};
