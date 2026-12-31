import { Request, Response } from 'express';
import Project from '../models/project.model.js';
import { User } from '../models/user.model.js';
import { HttpError } from '../helpers/httpError.js';
import { openLive } from '../helpers/live.js';
import { findOwnProject, ownProjectFilter } from '../helpers/projectAccess.js';
import {
  identifyRelevantFiles,
  streamChatResponse,
} from '../services/ai.service.js';
import { getFileContent } from '../services/github.service.js';

const MAX_MESSAGE_CHARS = 4000;

export const chatWithRepo = async (req: Request, res: Response) => {
  const message = req.body?.message;
  if (typeof message !== 'string' || !message.trim())
    throw new HttpError(400, 'Please type a question first.');
  if (message.length > MAX_MESSAGE_CHARS)
    throw new HttpError(
      400,
      `Please keep your question under ${MAX_MESSAGE_CHARS} characters.`,
    );

  const project = await findOwnProject(req.query.projectId, req.userID);

  const live = openLive(req, res);
  const watch = {
    onSwitch: () => live.send({ type: 'switch' }),
    signal: live.signal,
  };
  live.send({ type: 'start' });

  const selected = await identifyRelevantFiles(
    message,
    project.sourcePaths,
    watch,
  );
  live.send({ type: 'reading', files: selected });
  const files = await Promise.all(
    selected.map(async (path) => ({
      path,
      content: await getFileContent(project.owner, project.repoName, path),
    })),
  );
  const readable = files.filter((file) => file.content);
  // Without any source the AI would only be guessing.
  if (selected.length > 0 && readable.length === 0)
    throw new HttpError(
      503,
      "GitHub isn't letting us read the source files right now. Please try again later.",
    );
  const filesUsed = readable.map((file) => file.path);

  if (live.signal.aborted) return;
  live.send({ type: 'files', files: filesUsed });

  const pieces = streamChatResponse(
    {
      name: `${project.owner}/${project.repoName}`,
      analysis: project.aiAnalysis,
    },
    readable
      .map((file) => `--- FILE: ${file.path} ---\n${file.content}`)
      .join('\n\n'),
    message,
    project.chatHistory,
    watch,
  );

  let answer = '';
  for await (const text of pieces) {
    answer += text;
    live.send({ type: 'text', text });
  }
  if (!answer) return; // stopped before the first word

  // After a stop, the part that was already written is kept.
  const timestamp = new Date();
  await Project.updateOne(
    { _id: project._id },
    {
      $push: {
        chatHistory: {
          $each: [
            { role: 'user', content: message, timestamp },
            { role: 'model', content: answer, filesUsed, timestamp },
          ],
        },
      },
    },
  );

  return live.finish(200, { response: answer, filesUsed }, {});
};

export const deleteRepo = async (req: Request, res: Response) => {
  const filter = ownProjectFilter(req.query.projectId, req.userID);
  const deleted = await Project.findOneAndDelete(filter);
  if (!deleted) throw new HttpError(404, 'Project not found');

  await User.findByIdAndUpdate(req.userID, {
    $pull: { projects: deleted._id },
  });
  return res.status(200).json({ message: 'Repository deleted successfully' });
};
