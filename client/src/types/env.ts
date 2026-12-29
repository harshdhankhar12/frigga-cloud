export const ENVIRONMENTS = ['development', 'staging', 'production'] as const;
export type EnvironmentName = (typeof ENVIRONMENTS)[number];

export type AuditAction =
  | 'CREATE'
  | 'UPDATE'
  | 'DELETE'
  | 'BULK_IMPORT'
  | 'DRIFT_SYNC';

export interface ProjectSummary {
  id: string;
  name: string;
  slug: string;
  description: string;
  environments: EnvironmentName[];
  variableCounts: Record<EnvironmentName, number>;
  createdAt: string;
  updatedAt: string;
}

export interface EnvVariableDto {
  id: string;
  projectId: string;
  environment: EnvironmentName;
  key: string;
  value: string;
  isMasked: boolean;
  isSecret: boolean;
  description: string;
  updatedAt: string;
}

export interface BulkImportSummary {
  created: number;
  updated: number;
  skipped: number;
  totalParsed: number;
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
  createdAt: string;
}
