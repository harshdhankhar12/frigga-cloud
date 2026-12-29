import mongoose from 'mongoose';
import { AuditLog } from '../../models/AuditLog.js';
import { EnvVariable } from '../../models/EnvVariable.js';
import { ENVIRONMENTS, type EnvironmentName, type IProject, Project } from '../../models/Project.js';
import { AppError } from '../../utils/AppError.js';
import type { CreateProjectInput } from '../../validators/project.validators.js';

export interface ProjectSummaryDto {
  id: string;
  name: string;
  slug: string;
  description: string;
  environments: EnvironmentName[];
  variableCounts: Record<EnvironmentName, number>;
  createdAt: Date;
  updatedAt: Date;
}

function toSlug(name: string): string {
  const slug = name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return slug || `project-${Date.now()}`;
}

function buildEmptyCounts(): Record<EnvironmentName, number> {
  return {
    development: 0,
    staging: 0,
    production: 0,
  };
}

function toProjectDto(
  project: IProject,
  counts?: Record<EnvironmentName, number>
): ProjectSummaryDto {
  return {
    id: project._id.toString(),
    name: project.name,
    slug: project.slug,
    description: project.description,
    environments: project.environments,
    variableCounts: counts ?? buildEmptyCounts(),
    createdAt: project.createdAt,
    updatedAt: project.updatedAt,
  };
}

export async function getProjectForOwner(
  ownerId: string,
  projectId: string
): Promise<IProject> {
  const project = await Project.findOne({ _id: projectId, ownerId });
  if (!project) {
    throw new AppError('Project not found', 404, 'PROJECT_NOT_FOUND');
  }
  return project;
}

export async function listProjects(ownerId: string): Promise<ProjectSummaryDto[]> {
  const projects = await Project.find({ ownerId }).sort({ updatedAt: -1 });
  if (projects.length === 0) {
    return [];
  }

  const projectIds = projects.map((p) => p._id);
  const aggregated = await EnvVariable.aggregate<{
    _id: { projectId: mongoose.Types.ObjectId; environment: EnvironmentName };
    count: number;
  }>([
    { $match: { projectId: { $in: projectIds } } },
    {
      $group: {
        _id: { projectId: '$projectId', environment: '$environment' },
        count: { $sum: 1 },
      },
    },
  ]);

  const countsMap = new Map<string, Record<EnvironmentName, number>>();
  for (const row of aggregated) {
    const pid = row._id.projectId.toString();
    const current = countsMap.get(pid) ?? buildEmptyCounts();
    current[row._id.environment] = row.count;
    countsMap.set(pid, current);
  }

  return projects.map((project) =>
    toProjectDto(project, countsMap.get(project._id.toString()))
  );
}

export async function createProject(
  ownerId: string,
  input: CreateProjectInput
): Promise<ProjectSummaryDto> {
  const slug = toSlug(input.name);
  const environments = input.environments?.length
    ? input.environments
    : [...ENVIRONMENTS];

  const project = await Project.create({
    ownerId,
    name: input.name,
    slug,
    description: input.description ?? '',
    environments,
  });

  return toProjectDto(project);
}

export async function getProjectById(
  ownerId: string,
  projectId: string
): Promise<ProjectSummaryDto> {
  const project = await getProjectForOwner(ownerId, projectId);
  const aggregated = await EnvVariable.aggregate<{
    _id: EnvironmentName;
    count: number;
  }>([
    { $match: { projectId: project._id } },
    { $group: { _id: '$environment', count: { $sum: 1 } } },
  ]);

  const counts = buildEmptyCounts();
  for (const row of aggregated) {
    counts[row._id] = row.count;
  }

  return toProjectDto(project, counts);
}

export async function deleteProject(
  ownerId: string,
  projectId: string
): Promise<void> {
  const project = await getProjectForOwner(ownerId, projectId);
  await Promise.all([
    EnvVariable.deleteMany({ projectId: project._id }),
    AuditLog.deleteMany({ projectId: project._id }),
    Project.deleteOne({ _id: project._id }),
  ]);
}
