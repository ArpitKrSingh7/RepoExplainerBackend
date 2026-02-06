import express, { Router } from 'express';
import { chatWithRepo } from '../controllers/chat.controller.js';

const chatRouter = express.Router();

chatRouter.post('/chat', chatWithRepo);

export default chatRouter;
