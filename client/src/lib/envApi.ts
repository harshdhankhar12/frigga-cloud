import { apiClient } from '@/lib/api';
import type { ApiSuccessPayload } from '@/types/auth';
import type {
  AuditAction,
  AuditLogDto,
  BulkImportSummary,
  DriftReportDto,
  EnvironmentName,
  EnvVariableDto,
  ProjectSummary,
} from '@/types/env';

export async function fetchProjects(): Promise<ProjectSummary[]> {
  const res = await apiClient.get<ApiSuccessPayload<{ projects: ProjectSummary[] }>>(
    '/projects'
  );
  return res.data.data.projects;
}

export async function createProject(payload: {
  name: string;
  description: string;
  environments: EnvironmentName[];
}): Promise<ProjectSummary> {
  const res = await apiClient.post<ApiSuccessPayload<{ project: ProjectSummary }>>(
    '/projects',
    payload
  );
  return res.data.data.project;
}

export async function removeProject(projectId: string): Promise<void> {
  await apiClient.delete(`/projects/${projectId}`);
}

export async function fetchVariables(
  projectId: string,
  env: EnvironmentName,
  reveal: boolean
): Promise<EnvVariableDto[]> {
  const res = await apiClient.get<ApiSuccessPayload<{ variables: EnvVariableDto[] }>>(
    `/projects/${projectId}/vars`,
    { params: { env, reveal: String(reveal) } }
  );
  return res.data.data.variables;
}

export async function createVariable(
  projectId: string,
  payload: {
    environment: EnvironmentName;
    key: string;
    value: string;
    isSecret: boolean;
    description: string;
  }
): Promise<EnvVariableDto> {
  const res = await apiClient.post<ApiSuccessPayload<{ variable: EnvVariableDto }>>(
    `/projects/${projectId}/vars`,
    payload
  );
  return res.data.data.variable;
}

export async function updateVariable(
  projectId: string,
  varId: string,
  payload: {
    value?: string;
    isSecret?: boolean;
    description?: string;
  }
): Promise<EnvVariableDto> {
  const res = await apiClient.patch<ApiSuccessPayload<{ variable: EnvVariableDto }>>(
    `/projects/${projectId}/vars/${varId}`,
    payload
  );
  return res.data.data.variable;
}

export async function removeVariable(projectId: string, varId: string): Promise<void> {
  await apiClient.delete(`/projects/${projectId}/vars/${varId}`);
}

export async function bulkImportVariables(
  projectId: string,
  payload: {
    environment: EnvironmentName;
    rawText: string;
    overwrite: boolean;
  }
): Promise<BulkImportSummary> {
  const res = await apiClient.post<ApiSuccessPayload<BulkImportSummary>>(
    `/projects/${projectId}/vars/import`,
    payload
  );
  return res.data.data;
}

export async function fetchDriftReport(
  projectId: string,
  source: EnvironmentName,
  target: EnvironmentName
): Promise<DriftReportDto> {
  const res = await apiClient.get<ApiSuccessPayload<{ report: DriftReportDto }>>(
    `/projects/${projectId}/drift`,
    { params: { source, target } }
  );
  return res.data.data.report;
}

export async function exportEnvFile(
  projectId: string,
  env: EnvironmentName,
  template: boolean
): Promise<{ filename: string; content: string }> {
  const res = await apiClient.get<
    ApiSuccessPayload<{ filename: string; content: string }>
  >(`/projects/${projectId}/export`, {
    params: { env, template: String(template) },
  });
  return res.data.data;
}

export async function fetchAuditLogs(
  projectId: string,
  filters: {
    env?: EnvironmentName;
    action?: AuditAction;
    limit?: number;
  }
): Promise<AuditLogDto[]> {
  const res = await apiClient.get<ApiSuccessPayload<{ logs: AuditLogDto[] }>>(
    `/projects/${projectId}/audit`,
    { params: filters }
  );
  return res.data.data.logs;
}
