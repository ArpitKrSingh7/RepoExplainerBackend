import express from 'express';
import { validate } from '../middlewares/validation.js';
import { userValidationSchema } from '../models/userSignup.model.js';
import { loginUser, registerUser } from '../controllers/auth.controller.js';

const userRouter = express.Router();

userRouter.post('/register', validate(userValidationSchema), registerUser);
userRouter.post('/login', validate(userValidationSchema), loginUser);

export default userRouter;
