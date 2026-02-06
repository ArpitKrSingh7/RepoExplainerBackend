import express from 'express';
import { validate } from '../middlewares/validation.js';
import { userValidationSchema } from '../models/userSignup.model.js';
import {
  loginUser,
  registerUser,
  logoutUser,
} from '../controllers/auth.controller.js';
import { authMiddleware } from '../middlewares/auth.js';

const userRouter = express.Router();

userRouter.post('/register', validate(userValidationSchema), registerUser);
userRouter.post('/login', validate(userValidationSchema), loginUser);
userRouter.post('/logout', authMiddleware, logoutUser);

export default userRouter;
