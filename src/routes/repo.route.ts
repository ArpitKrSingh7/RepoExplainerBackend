import express from 'express';
import { analyzeRepo } from '../controllers/repo.controller.js';

const repoRouter = express.Router();

repoRouter.post('/repo', analyzeRepo);

export default repoRouter;
