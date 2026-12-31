import { Response, Request } from 'express';
import { getRepoTree, getFileContent } from '../services/github.service.js';
import {
  isHeroFile,
  isLogicalFile,
  rankFiles,
} from '../helpers/logicalFilter.js';
import { extractGithubInfo } from '../helpers/githubUrl.js';
import { HttpError } from '../helpers/httpError.js';
import { openLive } from '../helpers/live.js';
import { findOwnProject } from '../helpers/projectAccess.js';
import { getSummary } from '../services/ai.service.js';
import Project from '../models/project.model.js';
import { User } from '../models/user.model.js';

const MAX_PATHS_IN_SUMMARY = 1000;

export const analyzeRepo = async (req: Request, res: Response) => {
  const info =
    typeof req.body?.url === 'string' ? extractGithubInfo(req.body.url) : null;
  if (!info)
    throw new HttpError(
      400,
      'Please paste a GitHub repository link, like github.com/owner/repo.',
    );
  const { owner, repo } = info;
  const live = openLive(req, res);

  const existing = await Project.findOne({
    owner,
    repoName: repo,
    userId: req.userID,
  })
    .select('-treeStructure')
    .collation({ locale: 'en', strength: 2 }); // GitHub names ignore case
  if (existing) return live.finish(200, existing, { project: existing });

  const tree = await getRepoTree(owner, repo);
  const files = tree
    .filter((file) => file.type === 'blob' && isLogicalFile(file.path))
    .map(({ path, type, size }) => ({ path, type, size }));
  if (files.length === 0)
    throw new HttpError(
      422,
      `There is no source code to read in ${owner}/${repo}.`,
    );

  const paths = files.map((file) => file.path);
  const heroPaths = paths.filter(isHeroFile);
  live.send({ type: 'tree', count: paths.length, reading: heroPaths });
  const heroContents = await Promise.all(
    heroPaths.map(async (path) => {
      const content = await getFileContent(owner, repo, path);
      return `--- FILE: ${path} ---\n${content ?? '(unavailable)'}`;
    }),
  );

  if (live.signal.aborted) return;
  live.send({ type: 'writing' });
  const summary = await getSummary(
    [
      `Repository: ${owner}/${repo} (${paths.length} source files)`,
      `File tree:\n${rankFiles(paths, MAX_PATHS_IN_SUMMARY).join('\n')}`,
      `Key files:\n${heroContents.join('\n\n')}`,
    ].join('\n\n'),
    { onSwitch: () => live.send({ type: 'switch' }) },
  );
  if (live.signal.aborted) return; // cancelled: don't add it to the list

  const project = await Project.create({
    owner,
    repoName: repo,
    githubUrl: `https://github.com/${owner}/${repo}`,
    userId: req.userID,
    aiAnalysis: summary,
    treeStructure: files,
    chatHistory: [
      {
        role: 'model',
        content: `I've analyzed your repository! Here's a quick summary:\n\n${summary.summary}\n\n**Tech Stack:** ${summary.techStack.join(', ')}`,
        uiComponent: 'ProjectSummaryCard',
        uiData: summary,
        timestamp: new Date(),
      },
    ],
  });

  await User.findByIdAndUpdate(req.userID, {
    $push: { projects: project._id },
  });

  const { treeStructure: _tree, ...response } = project.toObject();
  return live.finish(201, response, { project: response });
};

export const getRepoFiles = async (req: Request, res: Response) => {
  const project = await findOwnProject(req.params.projectId, req.userID);
  return res.json({ files: project.sourcePaths });
};
