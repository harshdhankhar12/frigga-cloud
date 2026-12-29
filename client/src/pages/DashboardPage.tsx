import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { FolderPlus, Layers, LogOut, ShieldCheck, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { z } from 'zod';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  Label,
  Separator,
  Skeleton,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from '@/components/ui';
import { AuditTab } from '@/components/workspace/AuditTab';
import { DriftTab } from '@/components/workspace/DriftTab';
import { ImportExportTab } from '@/components/workspace/ImportExportTab';
import { VariablesTab } from '@/components/workspace/VariablesTab';
import { useAuth } from '@/context/AuthContext';
import { extractApiErrorMessage } from '@/lib/api';
import { createProject, fetchProjects, removeProject } from '@/lib/envApi';
import { ENVIRONMENTS, type ProjectSummary } from '@/types/env';

const createProjectSchema = z.object({
  name: z.string().trim().min(2, 'Project name must be at least 2 characters').max(80),
  description: z.string().trim().max(280),
});

export function DashboardPage() {
  const { user, logout } = useAuth();

  const [projects, setProjects] = useState<ProjectSummary[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [loadingProjects, setLoadingProjects] = useState(true);

  const [createOpen, setCreateOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [createError, setCreateError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deletingProject, setDeletingProject] = useState(false);

  const loadProjects = useCallback(async (preferredId?: string) => {
    setLoadingProjects(true);
    try {
      const list = await fetchProjects();
      setProjects(list);
      setSelectedId((prev) => {
        if (preferredId && list.some((p) => p.id === preferredId)) return preferredId;
        if (prev && list.some((p) => p.id === prev)) return prev;
        return list[0]?.id ?? null;
      });
    } catch (error) {
      toast.error(extractApiErrorMessage(error));
    } finally {
      setLoadingProjects(false);
    }
  }, []);

  useEffect(() => {
    void loadProjects();
  }, [loadProjects]);

  const selectedProject = projects.find((p) => p.id === selectedId) ?? null;

  const handleCreateProject = async (event: FormEvent) => {
    event.preventDefault();
    setCreateError(null);

    const parsed = createProjectSchema.safeParse({
      name: newName,
      description: newDesc,
    });

    if (!parsed.success) {
      setCreateError(parsed.error.issues[0]?.message ?? 'Invalid project details');
      return;
    }

    setCreating(true);
    try {
      const project = await createProject({
        name: parsed.data.name,
        description: parsed.data.description,
        environments: [...ENVIRONMENTS],
      });
      toast.success(`Created project ${project.name}`);
      setCreateOpen(false);
      setNewName('');
      setNewDesc('');
      await loadProjects(project.id);
    } catch (error) {
      toast.error(extractApiErrorMessage(error));
    } finally {
      setCreating(false);
    }
  };

  const handleDeleteProject = async () => {
    if (!selectedProject) return;
    setDeletingProject(true);
    try {
      await removeProject(selectedProject.id);
      toast.success(`Deleted ${selectedProject.name}`);
      setDeleteOpen(false);
      await loadProjects();
    } catch (error) {
      toast.error(extractApiErrorMessage(error));
    } finally {
      setDeletingProject(false);
    }
  };

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <header className="border-b border-border bg-card">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="h-4 w-4 text-foreground" />
            <span className="text-sm font-semibold tracking-tight">EnvGuard</span>
            <Badge variant="outline" className="font-mono text-[11px]">
              drift-tracker
            </Badge>
          </div>

          <div className="flex items-center gap-3">
            <span className="text-xs text-muted-foreground hidden sm:inline">
              {user?.email}
            </span>
            <Button variant="outline" size="sm" onClick={logout}>
              <LogOut className="h-3.5 w-3.5" />
              Sign out
            </Button>
          </div>
        </div>
      </header>

      <div className="mx-auto w-full max-w-7xl flex-1 grid grid-cols-1 gap-6 p-4 sm:p-6 lg:grid-cols-12">
        <aside className="lg:col-span-3 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Projects
            </h2>
            <Button size="sm" variant="outline" onClick={() => setCreateOpen(true)}>
              <FolderPlus className="h-3.5 w-3.5" />
              New
            </Button>
          </div>

          {loadingProjects ? (
            <div className="space-y-2">
              <Skeleton className="h-14 w-full" />
              <Skeleton className="h-14 w-full" />
            </div>
          ) : projects.length === 0 ? (
            <Card>
              <CardContent className="p-4 text-center space-y-2">
                <p className="text-sm font-medium">No projects yet</p>
                <p className="text-xs text-muted-foreground">
                  Create a service project to start tracking environment variables.
                </p>
                <Button size="sm" className="w-full" onClick={() => setCreateOpen(true)}>
                  Create First Project
                </Button>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-1.5">
              {projects.map((project) => {
                const isSelected = project.id === selectedId;
                const totalVars =
                  project.variableCounts.development +
                  project.variableCounts.staging +
                  project.variableCounts.production;

                return (
                  <button
                    key={project.id}
                    type="button"
                    onClick={() => setSelectedId(project.id)}
                    className={`w-full rounded-md border px-3 py-2.5 text-left transition-colors cursor-pointer ${
                      isSelected
                        ? 'border-foreground bg-card'
                        : 'border-border bg-card/60 hover:bg-card'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-medium truncate">{project.name}</span>
                      <Badge variant="secondary" className="font-mono tabular-nums text-[11px]">
                        {totalVars}
                      </Badge>
                    </div>
                    <p className="mt-0.5 font-mono text-[11px] text-muted-foreground truncate">
                      {project.slug}
                    </p>
                  </button>
                );
              })}
            </div>
          )}
        </aside>

        <main className="lg:col-span-9">
          {loadingProjects ? (
            <div className="space-y-4">
              <Skeleton className="h-24 w-full" />
              <Skeleton className="h-64 w-full" />
            </div>
          ) : !selectedProject ? (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Layers className="h-4 w-4" />
                  Select or Create a Project
                </CardTitle>
                <CardDescription>
                  Organize environment keys across development, staging, and production, detect config drift, and export clean .env templates.
                </CardDescription>
              </CardHeader>
            </Card>
          ) : (
            <div className="space-y-5">
              <Card>
                <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <CardTitle className="text-lg">{selectedProject.name}</CardTitle>
                      <Badge variant="outline" className="font-mono text-[11px]">
                        {selectedProject.slug}
                      </Badge>
                    </div>
                    <CardDescription>
                      {selectedProject.description || 'No project description provided.'}
                    </CardDescription>
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      {selectedProject.environments.map((envName) => (
                        <Badge
                          key={envName}
                          variant="secondary"
                          className="font-mono tabular-nums text-[11px]"
                        >
                          {envName}: {selectedProject.variableCounts[envName]}
                        </Badge>
                      ))}
                    </div>
                  </div>

                  <Button
                    variant="outline"
                    size="sm"
                    className="text-destructive hover:text-destructive"
                    onClick={() => setDeleteOpen(true)}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Delete Project
                  </Button>
                </CardHeader>
              </Card>

              <Separator />

              <Tabs defaultValue="variables">
                <TabsList className="flex flex-wrap h-auto">
                  <TabsTrigger value="variables">Variables</TabsTrigger>
                  <TabsTrigger value="import-export">Import / Export</TabsTrigger>
                  <TabsTrigger value="drift">Drift Compare</TabsTrigger>
                  <TabsTrigger value="audit">Audit Log</TabsTrigger>
                </TabsList>

                <TabsContent value="variables">
                  <VariablesTab
                    key={`vars-${selectedProject.id}`}
                    project={selectedProject}
                    onChanged={() => void loadProjects(selectedProject.id)}
                  />
                </TabsContent>

                <TabsContent value="import-export">
                  <ImportExportTab
                    key={`io-${selectedProject.id}`}
                    project={selectedProject}
                    onChanged={() => void loadProjects(selectedProject.id)}
                  />
                </TabsContent>

                <TabsContent value="drift">
                  <DriftTab
                    key={`drift-${selectedProject.id}`}
                    project={selectedProject}
                    onChanged={() => void loadProjects(selectedProject.id)}
                  />
                </TabsContent>

                <TabsContent value="audit">
                  <AuditTab
                    key={`audit-${selectedProject.id}`}
                    project={selectedProject}
                  />
                </TabsContent>
              </Tabs>
            </div>
          )}
        </main>
      </div>

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create Project</DialogTitle>
            <DialogDescription>
              Provisions development, staging, and production environments for your service.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreateProject} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="project-name">Project Name</Label>
              <Input
                id="project-name"
                placeholder="billing-api"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="project-desc">Description (optional)</Label>
              <Input
                id="project-desc"
                placeholder="Stripe webhook & invoice processor"
                value={newDesc}
                onChange={(e) => setNewDesc(e.target.value)}
              />
            </div>

            {createError && <p className="text-xs text-destructive">{createError}</p>}

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setCreateOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={creating}>
                {creating ? 'Creating...' : 'Create Project'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <AlertDialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete {selectedProject?.name}?</AlertDialogTitle>
            <AlertDialogDescription>
              This permanently removes the project, all environment variables across every stage, and its audit history.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deletingProject}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              disabled={deletingProject}
              onClick={() => void handleDeleteProject()}
            >
              {deletingProject ? 'Deleting...' : 'Delete Project'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
