import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Copy, Eye, EyeOff, Lock, Pencil, Plus, Search, Trash2 } from 'lucide-react';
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
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Skeleton,
  Switch,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui';
import { extractApiErrorMessage } from '@/lib/api';
import {
  createVariable,
  fetchVariables,
  removeVariable,
  updateVariable,
} from '@/lib/envApi';
import type { EnvironmentName, EnvVariableDto, ProjectSummary } from '@/types/env';

const varFormSchema = z.object({
  key: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z][A-Z0-9_]*$/, 'Use UPPER_SNAKE_CASE (e.g. DATABASE_URL)'),
  value: z.string().max(4000),
  description: z.string().trim().max(240),
  isSecret: z.boolean(),
});

interface VariablesTabProps {
  project: ProjectSummary;
  onChanged: () => void;
}

export function VariablesTab({ project, onChanged }: VariablesTabProps) {
  const [environment, setEnvironment] = useState<EnvironmentName>(
    project.environments[0] ?? 'development'
  );
  const [revealSecrets, setRevealSecrets] = useState(false);
  const [search, setSearch] = useState('');
  const [variables, setVariables] = useState<EnvVariableDto[]>([]);
  const [loading, setLoading] = useState(true);

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingVar, setEditingVar] = useState<EnvVariableDto | null>(null);
  const [formKey, setFormKey] = useState('');
  const [formValue, setFormValue] = useState('');
  const [formDescription, setFormDescription] = useState('');
  const [formSecret, setFormSecret] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<EnvVariableDto | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (!project.environments.includes(environment)) {
      setEnvironment(project.environments[0] ?? 'development');
    }
  }, [project.environments, environment]);

  const loadVariables = useCallback(async () => {
    setLoading(true);
    try {
      const list = await fetchVariables(project.id, environment, revealSecrets);
      setVariables(list);
    } catch (error) {
      toast.error(extractApiErrorMessage(error));
    } finally {
      setLoading(false);
    }
  }, [project.id, environment, revealSecrets]);

  useEffect(() => {
    void loadVariables();
  }, [loadVariables]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return variables;
    return variables.filter(
      (v) =>
        v.key.toLowerCase().includes(q) ||
        v.description.toLowerCase().includes(q)
    );
  }, [variables, search]);

  const openCreateDialog = () => {
    setEditingVar(null);
    setFormKey('');
    setFormValue('');
    setFormDescription('');
    setFormSecret(false);
    setFormError(null);
    setDialogOpen(true);
  };

  const openEditDialog = (item: EnvVariableDto) => {
    setEditingVar(item);
    setFormKey(item.key);
    setFormValue(item.isMasked ? '' : item.value);
    setFormDescription(item.description);
    setFormSecret(item.isSecret);
    setFormError(null);
    setDialogOpen(true);
  };

  const handleSave = async (event: FormEvent) => {
    event.preventDefault();
    setFormError(null);

    if (editingVar) {
      setSaving(true);
      try {
        await updateVariable(project.id, editingVar.id, {
          ...(formValue !== '' || !editingVar.isMasked ? { value: formValue } : {}),
          isSecret: formSecret,
          description: formDescription,
        });
        toast.success(`Updated ${editingVar.key}`);
        setDialogOpen(false);
        await loadVariables();
        onChanged();
      } catch (error) {
        toast.error(extractApiErrorMessage(error));
      } finally {
        setSaving(false);
      }
      return;
    }

    const parsed = varFormSchema.safeParse({
      key: formKey,
      value: formValue,
      description: formDescription,
      isSecret: formSecret,
    });

    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message ?? 'Invalid input');
      return;
    }

    setSaving(true);
    try {
      await createVariable(project.id, {
        environment,
        key: parsed.data.key,
        value: parsed.data.value,
        isSecret: parsed.data.isSecret,
        description: parsed.data.description,
      });
      toast.success(`Added ${parsed.data.key}`);
      setDialogOpen(false);
      await loadVariables();
      onChanged();
    } catch (error) {
      toast.error(extractApiErrorMessage(error));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await removeVariable(project.id, deleteTarget.id);
      toast.success(`Deleted ${deleteTarget.key}`);
      setDeleteTarget(null);
      await loadVariables();
      onChanged();
    } catch (error) {
      toast.error(extractApiErrorMessage(error));
    } finally {
      setDeleting(false);
    }
  };

  const handleCopy = async (item: EnvVariableDto) => {
    if (item.isMasked) {
      toast.info('Enable "Reveal secrets" before copying a masked value');
      return;
    }
    await navigator.clipboard.writeText(`${item.key}=${item.value}`);
    toast.success(`Copied ${item.key}`);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="w-44">
            <Select
              value={environment}
              onValueChange={(val) => setEnvironment(val as EnvironmentName)}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {project.environments.map((envName) => (
                  <SelectItem key={envName} value={envName}>
                    {envName}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="relative w-56">
            <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Filter keys..."
              className="pl-8"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <Button
            variant="outline"
            size="sm"
            onClick={() => setRevealSecrets((prev) => !prev)}
          >
            {revealSecrets ? (
              <>
                <EyeOff className="h-3.5 w-3.5" />
                Hide secrets
              </>
            ) : (
              <>
                <Eye className="h-3.5 w-3.5" />
                Reveal secrets
              </>
            )}
          </Button>
        </div>

        <Button size="sm" onClick={openCreateDialog}>
          <Plus className="h-3.5 w-3.5" />
          Add Variable
        </Button>
      </div>

      {loading ? (
        <div className="space-y-2">
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-md border border-dashed border-border bg-card p-8 text-center space-y-2">
          <p className="text-sm font-medium">
            No variables in <span className="font-mono">{environment}</span>
          </p>
          <p className="text-xs text-muted-foreground">
            Add a single variable or bulk import an existing .env file.
          </p>
        </div>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Key</TableHead>
              <TableHead>Value</TableHead>
              <TableHead className="hidden md:table-cell">Note</TableHead>
              <TableHead className="w-28 text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.map((item) => (
              <TableRow key={item.id}>
                <TableCell className="font-mono text-xs font-medium">
                  <div className="flex items-center gap-2">
                    <span>{item.key}</span>
                    {item.isSecret && (
                      <Badge variant="outline" className="gap-1 px-1.5 py-0 text-[10px]">
                        <Lock className="h-2.5 w-2.5" />
                        secret
                      </Badge>
                    )}
                  </div>
                </TableCell>
                <TableCell className="font-mono text-xs text-muted-foreground max-w-xs truncate">
                  {item.value || <span className="italic opacity-60">(empty)</span>}
                </TableCell>
                <TableCell className="hidden md:table-cell text-xs text-muted-foreground max-w-xs truncate">
                  {item.description || '—'}
                </TableCell>
                <TableCell className="text-right">
                  <div className="inline-flex items-center gap-1">
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7"
                      title="Copy KEY=VALUE"
                      onClick={() => void handleCopy(item)}
                    >
                      <Copy className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7"
                      title="Edit variable"
                      onClick={() => openEditDialog(item)}
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7 text-destructive hover:text-destructive"
                      title="Delete variable"
                      onClick={() => setDeleteTarget(item)}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {editingVar ? `Edit ${editingVar.key}` : `Add Variable to ${environment}`}
            </DialogTitle>
            <DialogDescription>
              Keys are stored in UPPER_SNAKE_CASE and audited on every change.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSave} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="var-key">Key</Label>
              <Input
                id="var-key"
                className="font-mono uppercase"
                placeholder="DATABASE_URL"
                value={formKey}
                disabled={Boolean(editingVar)}
                onChange={(e) => setFormKey(e.target.value.toUpperCase())}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="var-value">
                Value {editingVar?.isMasked ? '(leave blank to keep existing secret)' : ''}
              </Label>
              <Input
                id="var-value"
                className="font-mono"
                type={formSecret && !revealSecrets ? 'password' : 'text'}
                placeholder={editingVar?.isMasked ? '••••••••' : 'Enter value'}
                value={formValue}
                onChange={(e) => setFormValue(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="var-desc">Description (optional)</Label>
              <Input
                id="var-desc"
                placeholder="Primary cluster connection string"
                value={formDescription}
                onChange={(e) => setFormDescription(e.target.value)}
              />
            </div>

            <div className="flex items-center justify-between rounded-md border border-border px-3 py-2.5">
              <div>
                <p className="text-sm font-medium">Mask as secret</p>
                <p className="text-xs text-muted-foreground">
                  Hides value by default in API responses and UI tables.
                </p>
              </div>
              <Switch checked={formSecret} onCheckedChange={setFormSecret} />
            </div>

            {formError && <p className="text-xs text-destructive">{formError}</p>}

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? 'Saving...' : editingVar ? 'Save Changes' : 'Create Variable'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <AlertDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete {deleteTarget?.key}?</AlertDialogTitle>
            <AlertDialogDescription>
              This removes {deleteTarget?.key} from {environment} and logs the deletion in the audit trail.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>Cancel</AlertDialogCancel>
            <AlertDialogAction disabled={deleting} onClick={() => void handleDelete()}>
              {deleting ? 'Deleting...' : 'Delete'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
