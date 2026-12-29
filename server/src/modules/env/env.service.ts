import { type AuditAction, AuditLog, type IAuditLog } from '../../models/AuditLog.js';
import { EnvVariable, type IEnvVariable } from '../../models/EnvVariable.js';
import type { EnvironmentName } from '../../models/Project.js';
import { AppError } from '../../utils/AppError.js';
import { parseEnvText } from '../../utils/envParser.js';
import type {
  BulkImportInput,
  CreateVarInput,
  UpdateVarInput,
} from '../../validators/env.validators.js';
import { getProjectForOwner } from '../projects/projects.service.js';

const MASKED_VALUE = '••••••••';

export interface EnvVarDto {
  id: string;
  projectId: string;
  environment: EnvironmentName;
  key: string;
  value: string;
  isMasked: boolean;
  isSecret: boolean;
  description: string;
  updatedAt: Date;
}

export interface DriftItemDto {
  key: string;
  status: 'missing_in_target' | 'extra_in_target' | 'different_value' | 'synced';
  sourceValue: string | null;
  targetValue: string | null;
  isSecret: boolean;
}

export interface DriftReportDto {
  source: EnvironmentName;
  target: EnvironmentName;
  summary: {
    missingInTarget: number;
    extraInTarget: number;
    differentValue: number;
    synced: number;
    totalKeys: number;
  };
  items: DriftItemDto[];
}

export interface AuditLogDto {
  id: string;
  projectId: string;
  environment: EnvironmentName;
  action: AuditAction;
  key: string;
  summary: string;
  createdAt: Date;
}

function toEnvVarDto(doc: IEnvVariable, reveal: boolean): EnvVarDto {
  const shouldMask = doc.isSecret && !reveal;
  return {
    id: doc._id.toString(),
    projectId: doc.projectId.toString(),
    environment: doc.environment,
    key: doc.key,
    value: shouldMask ? MASKED_VALUE : doc.value,
    isMasked: shouldMask,
    isSecret: doc.isSecret,
    description: doc.description,
    updatedAt: doc.updatedAt,
  };
}

function toAuditLogDto(doc: IAuditLog): AuditLogDto {
  return {
    id: doc._id.toString(),
    projectId: doc.projectId.toString(),
    environment: doc.environment,
    action: doc.action,
    key: doc.key,
    summary: doc.summary,
    createdAt: doc.createdAt,
  };
}

function assertEnvironmentEnabled(
  enabledEnvironments: EnvironmentName[],
  environment: EnvironmentName
): void {
  if (!enabledEnvironments.includes(environment)) {
    throw new AppError(
      `Environment "${environment}" is not enabled for this project`,
      400,
      'ENVIRONMENT_NOT_ENABLED'
    );
  }
}

async function recordAudit(params: {
  projectId: string;
  actorId: string;
  environment: EnvironmentName;
  action: AuditAction;
  key: string;
  summary: string;
}): Promise<void> {
  await AuditLog.create({
    projectId: params.projectId,
    actorId: params.actorId,
    environment: params.environment,
    action: params.action,
    key: params.key,
    summary: params.summary,
  });
}

export async function listVariables(
  ownerId: string,
  projectId: string,
  environment: EnvironmentName,
  reveal: boolean
): Promise<EnvVarDto[]> {
  const project = await getProjectForOwner(ownerId, projectId);
  assertEnvironmentEnabled(project.environments, environment);

  const vars = await EnvVariable.find({ projectId: project._id, environment }).sort({
    key: 1,
  });
  return vars.map((v) => toEnvVarDto(v, reveal));
}

export async function createVariable(
  ownerId: string,
  projectId: string,
  input: CreateVarInput
): Promise<EnvVarDto> {
  const project = await getProjectForOwner(ownerId, projectId);
  assertEnvironmentEnabled(project.environments, input.environment);

  const doc = await EnvVariable.create({
    projectId: project._id,
    environment: input.environment,
    key: input.key,
    value: input.value,
    isSecret: input.isSecret,
    description: input.description ?? '',
    updatedBy: ownerId,
  });

  await recordAudit({
    projectId,
    actorId: ownerId,
    environment: input.environment,
    action: 'CREATE',
    key: doc.key,
    summary: `Added ${doc.key} to ${input.environment}`,
  });

  return toEnvVarDto(doc, false);
}

export async function updateVariable(
  ownerId: string,
  projectId: string,
  varId: string,
  input: UpdateVarInput
): Promise<EnvVarDto> {
  await getProjectForOwner(ownerId, projectId);

  const existing = await EnvVariable.findOne({ _id: varId, projectId });
  if (!existing) {
    throw new AppError('Environment variable not found', 404, 'VARIABLE_NOT_FOUND');
  }

  if (input.value !== undefined) existing.value = input.value;
  if (input.isSecret !== undefined) existing.isSecret = input.isSecret;
  if (input.description !== undefined) existing.description = input.description;
  existing.updatedBy = ownerId as unknown as IEnvVariable['updatedBy'];

  await existing.save();

  await recordAudit({
    projectId,
    actorId: ownerId,
    environment: existing.environment,
    action: 'UPDATE',
    key: existing.key,
    summary: `Updated ${existing.key} in ${existing.environment}`,
  });

  return toEnvVarDto(existing, false);
}

export async function deleteVariable(
  ownerId: string,
  projectId: string,
  varId: string
): Promise<void> {
  await getProjectForOwner(ownerId, projectId);

  const existing = await EnvVariable.findOneAndDelete({ _id: varId, projectId });
  if (!existing) {
    throw new AppError('Environment variable not found', 404, 'VARIABLE_NOT_FOUND');
  }

  await recordAudit({
    projectId,
    actorId: ownerId,
    environment: existing.environment,
    action: 'DELETE',
    key: existing.key,
    summary: `Deleted ${existing.key} from ${existing.environment}`,
  });
}

export async function bulkImportVariables(
  ownerId: string,
  projectId: string,
  input: BulkImportInput
): Promise<{
  created: number;
  updated: number;
  skipped: number;
  totalParsed: number;
}> {
  const project = await getProjectForOwner(ownerId, projectId);
  assertEnvironmentEnabled(project.environments, input.environment);

  const { entries, errors } = parseEnvText(input.rawText);
  if (errors.length > 0) {
    throw new AppError('Invalid .env syntax detected', 400, 'ENV_PARSE_ERROR', errors);
  }
  if (entries.length === 0) {
    throw new AppError(
      'No valid KEY=VALUE pairs found in input',
      400,
      'EMPTY_ENV_IMPORT'
    );
  }

  const existingDocs = await EnvVariable.find({
    projectId: project._id,
    environment: input.environment,
    key: { $in: entries.map((e) => e.key) },
  });
  const existingMap = new Map(existingDocs.map((doc) => [doc.key, doc]));

  let created = 0;
  let updated = 0;
  let skipped = 0;

  for (const entry of entries) {
    const existing = existingMap.get(entry.key);
    if (!existing) {
      await EnvVariable.create({
        projectId: project._id,
        environment: input.environment,
        key: entry.key,
        value: entry.value,
        isSecret: entry.isSecret,
        description: '',
        updatedBy: ownerId,
      });
      created += 1;
      continue;
    }

    if (input.overwrite) {
      existing.value = entry.value;
      existing.isSecret = entry.isSecret;
      existing.updatedBy = ownerId as unknown as IEnvVariable['updatedBy'];
      await existing.save();
      updated += 1;
    } else {
      skipped += 1;
    }
  }

  await recordAudit({
    projectId,
    actorId: ownerId,
    environment: input.environment,
    action: 'BULK_IMPORT',
    key: `${entries.length} KEYS`,
    summary: `Bulk imported into ${input.environment} (${created} created, ${updated} updated, ${skipped} skipped)`,
  });

  return {
    created,
    updated,
    skipped,
    totalParsed: entries.length,
  };
}

export async function computeEnvironmentDrift(
  ownerId: string,
  projectId: string,
  source: EnvironmentName,
  target: EnvironmentName
): Promise<DriftReportDto> {
  const project = await getProjectForOwner(ownerId, projectId);
  assertEnvironmentEnabled(project.environments, source);
  assertEnvironmentEnabled(project.environments, target);

  const [sourceVars, targetVars] = await Promise.all([
    EnvVariable.find({ projectId: project._id, environment: source }),
    EnvVariable.find({ projectId: project._id, environment: target }),
  ]);

  const sourceMap = new Map(sourceVars.map((v) => [v.key, v]));
  const targetMap = new Map(targetVars.map((v) => [v.key, v]));
  const allKeys = Array.from(new Set([...sourceMap.keys(), ...targetMap.keys()])).sort();

  const items: DriftItemDto[] = [];
  let missingInTarget = 0;
  let extraInTarget = 0;
  let differentValue = 0;
  let synced = 0;

  for (const key of allKeys) {
    const src = sourceMap.get(key);
    const tgt = targetMap.get(key);
    const isSecret = Boolean(src?.isSecret || tgt?.isSecret);

    if (src && !tgt) {
      missingInTarget += 1;
      items.push({
        key,
        status: 'missing_in_target',
        sourceValue: isSecret ? MASKED_VALUE : src.value,
        targetValue: null,
        isSecret,
      });
    } else if (!src && tgt) {
      extraInTarget += 1;
      items.push({
        key,
        status: 'extra_in_target',
        sourceValue: null,
        targetValue: isSecret ? MASKED_VALUE : tgt.value,
        isSecret,
      });
    } else if (src && tgt) {
      if (src.value !== tgt.value) {
        differentValue += 1;
        items.push({
          key,
          status: 'different_value',
          sourceValue: isSecret ? MASKED_VALUE : src.value,
          targetValue: isSecret ? MASKED_VALUE : tgt.value,
          isSecret,
        });
      } else {
        synced += 1;
        items.push({
          key,
          status: 'synced',
          sourceValue: isSecret ? MASKED_VALUE : src.value,
          targetValue: isSecret ? MASKED_VALUE : tgt.value,
          isSecret,
        });
      }
    }
  }

  return {
    source,
    target,
    summary: {
      missingInTarget,
      extraInTarget,
      differentValue,
      synced,
      totalKeys: allKeys.length,
    },
    items,
  };
}

function formatEnvValue(value: string): string {
  if (/[\s#"']/.test(value) || value === '') {
    const escaped = value.replace(/"/g, '\\"');
    return `"${escaped}"`;
  }
  return value;
}

export async function exportEnvironment(
  ownerId: string,
  projectId: string,
  environment: EnvironmentName,
  template: boolean
): Promise<{ filename: string; content: string }> {
  const project = await getProjectForOwner(ownerId, projectId);
  assertEnvironmentEnabled(project.environments, environment);

  const vars = await EnvVariable.find({ projectId: project._id, environment }).sort({
    key: 1,
  });

  const lines = vars.map((v) =>
    template ? `${v.key}=` : `${v.key}=${formatEnvValue(v.value)}`
  );

  return {
    filename: template ? `${project.slug}.${environment}.env.example` : `${project.slug}.${environment}.env`,
    content: lines.join('\n') + (lines.length > 0 ? '\n' : ''),
  };
}

export async function listAuditLogs(
  ownerId: string,
  projectId: string,
  filters: {
    env?: EnvironmentName;
    action?: AuditAction;
    limit: number;
  }
): Promise<AuditLogDto[]> {
  await getProjectForOwner(ownerId, projectId);

  const query: Record<string, unknown> = { projectId };
  if (filters.env) query.environment = filters.env;
  if (filters.action) query.action = filters.action;

  const logs = await AuditLog.find(query)
    .sort({ createdAt: -1 })
    .limit(filters.limit);

  return logs.map(toAuditLogDto);
}
