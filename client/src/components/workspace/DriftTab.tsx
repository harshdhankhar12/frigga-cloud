import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { ArrowRight, GitCompare, RefreshCw } from 'lucide-react';
import { toast } from 'sonner';
import {
  Badge,
  Button,
  Card,
  CardContent,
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
import { createVariable, fetchDriftReport } from '@/lib/envApi';
import type {
  DriftItemDto,
  DriftReportDto,
  EnvironmentName,
  ProjectSummary,
} from '@/types/env';

interface DriftTabProps {
  project: ProjectSummary;
  onChanged: () => void;
}

const STATUS_BADGE: Record<
  DriftItemDto['status'],
  { label: string; variant: 'destructive' | 'warning' | 'secondary' | 'success' }
> = {
  missing_in_target: { label: 'Missing in target', variant: 'destructive' },
  different_value: { label: 'Different value', variant: 'warning' },
  extra_in_target: { label: 'Extra in target', variant: 'secondary' },
  synced: { label: 'Synced', variant: 'success' },
};

export function DriftTab({ project, onChanged }: DriftTabProps) {
  const envs = project.environments;
  const [source, setSource] = useState<EnvironmentName>(envs[0] ?? 'development');
  const [target, setTarget] = useState<EnvironmentName>(
    envs[envs.length - 1] ?? 'production'
  );
  const [statusFilter, setStatusFilter] = useState<'all' | DriftItemDto['status']>('all');
  const [report, setReport] = useState<DriftReportDto | null>(null);
  const [loading, setLoading] = useState(false);

  const [syncTarget, setSyncTarget] = useState<DriftItemDto | null>(null);
  const [syncValue, setSyncValue] = useState('');
  const [syncSecret, setSyncSecret] = useState(false);
  const [syncing, setSyncing] = useState(false);

  const loadDrift = useCallback(async () => {
    if (source === target) {
      setReport(null);
      return;
    }
    setLoading(true);
    try {
      const data = await fetchDriftReport(project.id, source, target);
      setReport(data);
    } catch (error) {
      toast.error(extractApiErrorMessage(error));
    } finally {
      setLoading(false);
    }
  }, [project.id, source, target]);

  useEffect(() => {
    void loadDrift();
  }, [loadDrift]);

  const visibleItems = useMemo(() => {
    if (!report) return [];
    if (statusFilter === 'all') return report.items;
    return report.items.filter((item) => item.status === statusFilter);
  }, [report, statusFilter]);

  const openSyncModal = (item: DriftItemDto) => {
    setSyncTarget(item);
    setSyncValue(item.isSecret ? '' : item.sourceValue ?? '');
    setSyncSecret(item.isSecret);
  };

  const handleSync = async (event: FormEvent) => {
    event.preventDefault();
    if (!syncTarget) return;

    setSyncing(true);
    try {
      await createVariable(project.id, {
        environment: target,
        key: syncTarget.key,
        value: syncValue,
        isSecret: syncSecret,
        description: `Synced from ${source}`,
      });
      toast.success(`Added ${syncTarget.key} to ${target}`);
      setSyncTarget(null);
      await loadDrift();
      onChanged();
    } catch (error) {
      toast.error(extractApiErrorMessage(error));
    } finally {
      setSyncing(false);
    }
  };

  if (envs.length < 2) {
    return (
      <div className="rounded-md border border-dashed border-border bg-card p-8 text-center">
        <p className="text-sm font-medium">At least two environments are required to compare drift.</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <div className="w-40">
            <Select
              value={source}
              onValueChange={(val) => setSource(val as EnvironmentName)}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {envs.map((e) => (
                  <SelectItem key={e} value={e}>
                    {e}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <ArrowRight className="h-4 w-4 text-muted-foreground" />
          <div className="w-40">
            <Select
              value={target}
              onValueChange={(val) => setTarget(val as EnvironmentName)}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {envs.map((e) => (
                  <SelectItem key={e} value={e}>
                    {e}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className="w-44">
            <Select
              value={statusFilter}
              onValueChange={(val) =>
                setStatusFilter(val as 'all' | DriftItemDto['status'])
              }
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All statuses</SelectItem>
                <SelectItem value="missing_in_target">Missing in target</SelectItem>
                <SelectItem value="different_value">Different value</SelectItem>
                <SelectItem value="extra_in_target">Extra in target</SelectItem>
                <SelectItem value="synced">Synced</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <Button variant="outline" size="sm" onClick={() => void loadDrift()}>
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </Button>
        </div>
      </div>

      {source === target ? (
        <div className="rounded-md border border-dashed border-border bg-card p-8 text-center">
          <p className="text-sm text-muted-foreground">
            Select two different environments to inspect configuration drift.
          </p>
        </div>
      ) : loading ? (
        <div className="space-y-2">
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-40 w-full" />
        </div>
      ) : report ? (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Card>
              <CardContent className="p-4">
                <p className="text-xs text-muted-foreground">Missing in {target}</p>
                <p className="mt-1 text-2xl font-semibold tabular-nums text-red-700">
                  {report.summary.missingInTarget}
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <p className="text-xs text-muted-foreground">Different value</p>
                <p className="mt-1 text-2xl font-semibold tabular-nums text-amber-700">
                  {report.summary.differentValue}
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <p className="text-xs text-muted-foreground">Extra in {target}</p>
                <p className="mt-1 text-2xl font-semibold tabular-nums">
                  {report.summary.extraInTarget}
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <p className="text-xs text-muted-foreground">Synced</p>
                <p className="mt-1 text-2xl font-semibold tabular-nums text-emerald-700">
                  {report.summary.synced}
                </p>
              </CardContent>
            </Card>
          </div>

          {visibleItems.length === 0 ? (
            <div className="rounded-md border border-dashed border-border bg-card p-8 text-center">
              <GitCompare className="mx-auto h-5 w-5 text-muted-foreground mb-2" />
              <p className="text-sm text-muted-foreground">
                No keys match the selected drift filter.
              </p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Key</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="hidden md:table-cell">{source}</TableHead>
                  <TableHead className="hidden md:table-cell">{target}</TableHead>
                  <TableHead className="w-32 text-right">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {visibleItems.map((item) => {
                  const badge = STATUS_BADGE[item.status];
                  return (
                    <TableRow key={item.key}>
                      <TableCell className="font-mono text-xs font-medium">
                        {item.key}
                      </TableCell>
                      <TableCell>
                        <Badge variant={badge.variant}>{badge.label}</Badge>
                      </TableCell>
                      <TableCell className="hidden md:table-cell font-mono text-xs text-muted-foreground max-w-[180px] truncate">
                        {item.sourceValue ?? '—'}
                      </TableCell>
                      <TableCell className="hidden md:table-cell font-mono text-xs text-muted-foreground max-w-[180px] truncate">
                        {item.targetValue ?? '—'}
                      </TableCell>
                      <TableCell className="text-right">
                        {item.status === 'missing_in_target' ? (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => openSyncModal(item)}
                          >
                            Add to {target}
                          </Button>
                        ) : (
                          <span className="text-xs text-muted-foreground">—</span>
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </>
      ) : null}

      <Dialog
        open={Boolean(syncTarget)}
        onOpenChange={(open) => {
          if (!open) setSyncTarget(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              Add {syncTarget?.key} to {target}
            </DialogTitle>
            <DialogDescription>
              Resolve configuration drift by providing the {target} value for {syncTarget?.key}.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSync} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="sync-value">Value for {target}</Label>
              <Input
                id="sync-value"
                className="font-mono"
                type={syncSecret ? 'password' : 'text'}
                placeholder="Enter target value"
                value={syncValue}
                onChange={(e) => setSyncValue(e.target.value)}
              />
            </div>

            <div className="flex items-center justify-between rounded-md border border-border px-3 py-2.5">
              <div>
                <p className="text-sm font-medium">Mask as secret</p>
                <p className="text-xs text-muted-foreground">
                  Recommended for API keys, tokens, and connection URIs.
                </p>
              </div>
              <Switch checked={syncSecret} onCheckedChange={setSyncSecret} />
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setSyncTarget(null)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={syncing}>
                {syncing ? 'Adding...' : `Add to ${target}`}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
