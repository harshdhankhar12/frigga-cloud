import type { NextFunction, Response } from 'express';
import type { AuthenticatedRequest } from '../../middleware/requireAuth.js';
import type { AuditAction } from '../../models/AuditLog.js';
import type { EnvironmentName } from '../../models/Project.js';
import { AppError } from '../../utils/AppError.js';
import {
  bulkImportVariables,
  computeEnvironmentDrift,
  createVariable,
  deleteVariable,
  exportEnvironment,
  listAuditLogs,
  listVariables,
  updateVariable,
} from './env.service.js';

function requireUserId(req: AuthenticatedRequest): string {
  if (!req.user) {
    throw new AppError('Authentication required', 401, 'UNAUTHORIZED');
  }
  return req.user.id;
}

export async function listVarsHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const vars = await listVariables(
      requireUserId(req),
      String(req.params.projectId),
      req.query.env as EnvironmentName,
      Boolean(req.query.reveal)
    );
    res.status(200).json({ success: true, data: { variables: vars } });
  } catch (error) {
    next(error);
  }
}

export async function createVarHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const variable = await createVariable(
      requireUserId(req),
      String(req.params.projectId),
      req.body
    );
    res.status(201).json({ success: true, data: { variable } });
  } catch (error) {
    next(error);
  }
}

export async function updateVarHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const variable = await updateVariable(
      requireUserId(req),
      String(req.params.projectId),
      String(req.params.varId),
      req.body
    );
    res.status(200).json({ success: true, data: { variable } });
  } catch (error) {
    next(error);
  }
}

export async function deleteVarHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    await deleteVariable(
      requireUserId(req),
      String(req.params.projectId),
      String(req.params.varId)
    );
    res.status(200).json({ success: true, data: { deleted: true } });
  } catch (error) {
    next(error);
  }
}

export async function bulkImportHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const summary = await bulkImportVariables(
      requireUserId(req),
      String(req.params.projectId),
      req.body
    );
    res.status(200).json({ success: true, data: summary });
  } catch (error) {
    next(error);
  }
}

export async function driftHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const report = await computeEnvironmentDrift(
      requireUserId(req),
      String(req.params.projectId),
      req.query.source as EnvironmentName,
      req.query.target as EnvironmentName
    );
    res.status(200).json({ success: true, data: { report } });
  } catch (error) {
    next(error);
  }
}

export async function exportHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const result = await exportEnvironment(
      requireUserId(req),
      String(req.params.projectId),
      req.query.env as EnvironmentName,
      Boolean(req.query.template)
    );
    res.status(200).json({ success: true, data: result });
  } catch (error) {
    next(error);
  }
}

export async function auditHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const logs = await listAuditLogs(
      requireUserId(req),
      String(req.params.projectId),
      {
        env: req.query.env as EnvironmentName | undefined,
        action: req.query.action as AuditAction | undefined,
        limit: Number(req.query.limit ?? 50),
      }
    );
    res.status(200).json({ success: true, data: { logs } });
  } catch (error) {
    next(error);
  }
}
