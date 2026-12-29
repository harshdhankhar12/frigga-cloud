import type { NextFunction, Response } from 'express';
import type { AuthenticatedRequest } from '../../middleware/requireAuth.js';
import { AppError } from '../../utils/AppError.js';
import {
  createProject,
  deleteProject,
  getProjectById,
  listProjects,
} from './projects.service.js';

function requireUserId(req: AuthenticatedRequest): string {
  if (!req.user) {
    throw new AppError('Authentication required', 401, 'UNAUTHORIZED');
  }
  return req.user.id;
}

export async function listProjectsHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const projects = await listProjects(requireUserId(req));
    res.status(200).json({ success: true, data: { projects } });
  } catch (error) {
    next(error);
  }
}

export async function createProjectHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const project = await createProject(requireUserId(req), req.body);
    res.status(201).json({ success: true, data: { project } });
  } catch (error) {
    next(error);
  }
}

export async function getProjectHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const project = await getProjectById(
      requireUserId(req),
      String(req.params.projectId)
    );
    res.status(200).json({ success: true, data: { project } });
  } catch (error) {
    next(error);
  }
}

export async function deleteProjectHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    await deleteProject(requireUserId(req), String(req.params.projectId));
    res.status(200).json({ success: true, data: { deleted: true } });
  } catch (error) {
    next(error);
  }
}
