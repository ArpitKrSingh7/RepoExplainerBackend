import { isValidObjectId } from 'mongoose';
import Project from '../models/project.model.js';
import { HttpError } from './httpError.js';
import { isLogicalFile } from './logicalFilter.js';

const notFound = () => new HttpError(404, 'Project not found');

export const ownProjectFilter = (projectId: unknown, userId?: string) => {
  if (typeof projectId !== 'string' || !isValidObjectId(projectId) || !userId)
    throw notFound();
  return { _id: projectId, userId };
};

/** Loads a project only if it belongs to the user, with its readable file paths. */
export const findOwnProject = async (projectId: unknown, userId?: string) => {
  const project = await Project.findOne(ownProjectFilter(projectId, userId));
  if (!project) throw notFound();

  // Older projects stored the unfiltered GitHub tree, so filter again here.
  const sourcePaths = (project.treeStructure ?? [])
    .filter((file) => file.type !== 'tree' && isLogicalFile(file.path))
    .map((file) => file.path as string);
  return Object.assign(project, { sourcePaths });
};
