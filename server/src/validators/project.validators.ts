import { z } from 'zod';
import { ENVIRONMENTS } from '../models/Project.js';

export const objectIdSchema = z
  .string()
  .regex(/^[a-f\d]{24}$/i, 'Invalid resource identifier');

export const projectParamsSchema = z.object({
  params: z.object({
    projectId: objectIdSchema,
  }),
});

export const createProjectSchema = z.object({
  body: z.object({
    name: z.string().trim().min(2, 'Project name must be at least 2 characters').max(80),
    description: z.string().trim().max(280).optional().default(''),
    environments: z
      .array(z.enum(ENVIRONMENTS))
      .min(1, 'Select at least one environment')
      .optional(),
  }),
});

export type CreateProjectInput = z.infer<typeof createProjectSchema>['body'];
