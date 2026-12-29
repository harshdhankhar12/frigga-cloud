import { z } from 'zod';
import { AUDIT_ACTIONS } from '../models/AuditLog.js';
import { ENVIRONMENTS } from '../models/Project.js';
import { objectIdSchema } from './project.validators.js';

export const ENV_KEY_REGEX = /^[A-Z][A-Z0-9_]*$/;

export const listVarsSchema = z.object({
  params: z.object({
    projectId: objectIdSchema,
  }),
  query: z.object({
    env: z.enum(ENVIRONMENTS),
    reveal: z
      .enum(['true', 'false'])
      .optional()
      .transform((val) => val === 'true'),
  }),
});

export const createVarSchema = z.object({
  params: z.object({
    projectId: objectIdSchema,
  }),
  body: z.object({
    environment: z.enum(ENVIRONMENTS),
    key: z
      .string()
      .trim()
      .toUpperCase()
      .regex(ENV_KEY_REGEX, 'Key must be UPPER_SNAKE_CASE (e.g. DATABASE_URL)')
      .max(120),
    value: z.string().max(4000),
    isSecret: z.boolean().optional().default(false),
    description: z.string().trim().max(240).optional().default(''),
  }),
});

export const updateVarSchema = z.object({
  params: z.object({
    projectId: objectIdSchema,
    varId: objectIdSchema,
  }),
  body: z
    .object({
      value: z.string().max(4000).optional(),
      isSecret: z.boolean().optional(),
      description: z.string().trim().max(240).optional(),
    })
    .refine(
      (data) =>
        data.value !== undefined ||
        data.isSecret !== undefined ||
        data.description !== undefined,
      'At least one field must be provided for update'
    ),
});

export const deleteVarSchema = z.object({
  params: z.object({
    projectId: objectIdSchema,
    varId: objectIdSchema,
  }),
});

export const bulkImportSchema = z.object({
  params: z.object({
    projectId: objectIdSchema,
  }),
  body: z.object({
    environment: z.enum(ENVIRONMENTS),
    rawText: z.string().trim().min(1, 'Paste at least one KEY=VALUE line').max(50000),
    overwrite: z.boolean().optional().default(false),
  }),
});

export const driftQuerySchema = z.object({
  params: z.object({
    projectId: objectIdSchema,
  }),
  query: z
    .object({
      source: z.enum(ENVIRONMENTS),
      target: z.enum(ENVIRONMENTS),
    })
    .refine((q) => q.source !== q.target, 'Source and target environments must differ'),
});

export const exportQuerySchema = z.object({
  params: z.object({
    projectId: objectIdSchema,
  }),
  query: z.object({
    env: z.enum(ENVIRONMENTS),
    template: z
      .enum(['true', 'false'])
      .optional()
      .transform((val) => val === 'true'),
  }),
});

export const auditQuerySchema = z.object({
  params: z.object({
    projectId: objectIdSchema,
  }),
  query: z.object({
    env: z.enum(ENVIRONMENTS).optional(),
    action: z.enum(AUDIT_ACTIONS).optional(),
    limit: z.coerce.number().int().min(1).max(200).optional().default(50),
  }),
});

export type CreateVarInput = z.infer<typeof createVarSchema>['body'];
export type UpdateVarInput = z.infer<typeof updateVarSchema>['body'];
export type BulkImportInput = z.infer<typeof bulkImportSchema>['body'];
