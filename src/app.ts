import express from 'express';
import { errorHandler } from './middlewares/errorHandler.js';
import cors from 'cors';
import { Request, Response } from 'express';
import userRouter from './routes/users.route.js';
import { connectMongoDB } from './db.js';
import repoRouter from './routes/repo.route.js';
import cookieParse from 'cookie-parser';
import chatRouter from './routes/chat.route.js';
const app = express();

app.use(
  cors({
    origin: (origin, callback) => {
      callback(null, true);
    },
    credentials: true,
    allowedHeaders: ['Content-Type', 'Authorization'],
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  }),
);
app.use(cookieParse());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

connectMongoDB(); // MongoDB Connection!

// Routes!! Here!!

app.use('/api/user', userRouter);
app.use('/api', repoRouter);
app.use('/api/user', chatRouter);

app.get('/', (_req: Request, res: Response) => {
  res.json({ message: 'Backend API' });
});

// Error Handler At the last!!
app.use(errorHandler);

export default app;
