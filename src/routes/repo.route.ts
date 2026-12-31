import express from 'express';
import { analyzeRepo, getRepoFiles } from '../controllers/repo.controller.js';
import { authMiddleware } from '../middlewares/auth.js';
const repoRouter = express.Router();

repoRouter.post('/repo', authMiddleware, analyzeRepo);
repoRouter.get('/repo/:projectId/files', authMiddleware, getRepoFiles);

export default repoRouter;
