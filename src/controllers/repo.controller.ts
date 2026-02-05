// GitHub URL submission & status
import { Response, Request } from 'express';
import { getRepoTree, getFileContent } from '../services/github.service.js';
import { isLogicalFile } from '../helpers/logicalFilter.js';
import { getSummary } from '../services/ai.service.js';
import Project from '../models/project.model.js';

const extractGithubInfo = (url: string) => {
  const match = url.match(
    /github\.com\/([^\/]+)\/([^\/?#]+)(?:\.git)?(?:\/|$)/,
  );

  if (match) {
    return {
      owner: match[1],
      repo: match[2].replace(/\.git$/, ''),
    };
  }
  return null;
};

export const analyzeRepo = async (req: Request, res: Response) => {
  const repoUrl = req.body.url;
  if (typeof repoUrl != 'string')
    return res.status(403).json({ message: 'URL is not string' });
  const info = extractGithubInfo(repoUrl);

  if (!info) return res.status(400).json({ error: 'Invalid GitHub URL' });

  const { owner, repo } = info;
  console.log(`Targeting Owner: ${owner}, Repo: ${repo}`);

  const existingProject = await Project.findOne({
    owner: owner,
    repoName: repo,
    userId: req.userID, // Ensure this matches only the current user
  });

  if (existingProject) {
    console.log(`Returning existing project for ${owner}/${repo}`);
    return res.status(200).json(existingProject);
  }

  const repoTree = await getRepoTree(owner, repo);

  if (!repoTree) {
    return res.status(402).json({ error: 'Failed getting repoTree' });
  }

  const filteredRepoTree = repoTree.filter(
    (file: any) => file.type === 'blob' && isLogicalFile(file.path),
  );

  // Find the manifest and readme
  const heroFiles = filteredRepoTree.filter((f: any) => {
    const p = f.path.toLowerCase();
    return p === 'readme.md' || p === 'package.json' || p === 'cargo.toml';
  });

  const fileContents = await Promise.all(
    heroFiles.map(async (file: any) => {
      const content = await getFileContent(owner, repo, file.path); // Use your existing fetcher
      return `--- File: ${file.path} ---\n${content}`;
    }),
  );

  const fullFileContext = fileContents.join('\n\n');

  const combinedContext = `
    Project File Structure:
    ${repoTree}

    Key File Contents:
    ${fullFileContext}
    `;

  const summary = await getSummary(combinedContext);

  if (!summary) {
    return res.status(500).json({ error: 'AI Summary generation failed' });
  }

  const initialChatMessage = {
    role: 'model',
    content: `I've analyzed your repository! Here's a quick summary:\n\n${summary.summary}\n\n**Tech Stack:** ${summary.techStack.join(', ')}`,
    uiComponent: 'ProjectSummaryCard',
    uiData: summary,
    timestamp: new Date(),
  };

  const project = await Project.create({
    owner: owner,
    repoName: repo,
    githubUrl: repoUrl,
    userId: req.userID,

    aiAnalysis: {
      projectName: summary.projectName,
      summary: summary.summary,
      techStack: summary.techStack,
      keyFeatures: summary.keyFeatures,
      architecture: summary.architecture,
      complexity: summary.complexity,
    },

    treeStructure: repoTree,

    chatHistory: [initialChatMessage],

    vectorNamespace: '',
  });

  res.status(201).json(project);
};
