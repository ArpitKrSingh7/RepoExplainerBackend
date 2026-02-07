import express, { Router } from 'express';
import { chatWithRepo } from '../controllers/chat.controller.js';
import { authMiddleware } from '../middlewares/auth.js';

const chatRouter = express.Router();

chatRouter.post('/chat', authMiddleware, chatWithRepo);

export default chatRouter;
