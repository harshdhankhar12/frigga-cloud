import { Router } from 'express';
import { requireAuth } from '../../middleware/requireAuth.js';
import { validateRequest } from '../../middleware/validateRequest.js';
import {
  createProjectSchema,
  projectParamsSchema,
} from '../../validators/project.validators.js';
import {
  createProjectHandler,
  deleteProjectHandler,
  getProjectHandler,
  listProjectsHandler,
} from './projects.controller.js';

export const projectsRouter = Router();

projectsRouter.use(requireAuth);

projectsRouter.get('/', listProjectsHandler);
projectsRouter.post('/', validateRequest(createProjectSchema), createProjectHandler);
projectsRouter.get('/:projectId', validateRequest(projectParamsSchema), getProjectHandler);
projectsRouter.delete('/:projectId', validateRequest(projectParamsSchema), deleteProjectHandler);
