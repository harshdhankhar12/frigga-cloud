import { useCallback, useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { toast } from 'sonner';
import {
  Badge,
  Button,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui';
import { extractApiErrorMessage } from '@/lib/api';
import { fetchAuditLogs } from '@/lib/envApi';
import type {
  AuditAction,
  AuditLogDto,
  EnvironmentName,
  ProjectSummary,
} from '@/types/env';

interface AuditTabProps {
  project: ProjectSummary;
}

const ACTION_BADGE: Record<
  AuditAction,
  'default' | 'secondary' | 'destructive' | 'warning' | 'success'
> = {
  CREATE: 'success',
  UPDATE: 'warning',
  DELETE: 'destructive',
  BULK_IMPORT: 'default',
  DRIFT_SYNC: 'secondary',
};

export function AuditTab({ project }: AuditTabProps) {
  const [envFilter, setEnvFilter] = useState<'all' | EnvironmentName>('all');
  const [actionFilter, setActionFilter] = useState<'all' | AuditAction>('all');
  const [logs, setLogs] = useState<AuditLogDto[]>([]);
  const [loading, setLoading] = useState(true);

  const loadLogs = useCallback(async () => {
    setLoading(true);
    try {
      const data = await fetchAuditLogs(project.id, {
        ...(envFilter !== 'all' ? { env: envFilter } : {}),
        ...(actionFilter !== 'all' ? { action: actionFilter } : {}),
        limit: 100,
      });
      setLogs(data);
    } catch (error) {
      toast.error(extractApiErrorMessage(error));
    } finally {
      setLoading(false);
    }
  }, [project.id, envFilter, actionFilter]);

  useEffect(() => {
    void loadLogs();
  }, [loadLogs]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <div className="w-40">
            <Select
              value={envFilter}
              onValueChange={(val) => setEnvFilter(val as 'all' | EnvironmentName)}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All environments</SelectItem>
                {project.environments.map((envName) => (
                  <SelectItem key={envName} value={envName}>
                    {envName}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="w-40">
            <Select
              value={actionFilter}
              onValueChange={(val) => setActionFilter(val as 'all' | AuditAction)}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All actions</SelectItem>
                <SelectItem value="CREATE">CREATE</SelectItem>
                <SelectItem value="UPDATE">UPDATE</SelectItem>
                <SelectItem value="DELETE">DELETE</SelectItem>
                <SelectItem value="BULK_IMPORT">BULK_IMPORT</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        <Button variant="outline" size="sm" onClick={() => void loadLogs()}>
          <RefreshCw className="h-3.5 w-3.5" />
          Refresh
        </Button>
      </div>

      {loading ? (
        <div className="space-y-2">
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
        </div>
      ) : logs.length === 0 ? (
        <div className="rounded-md border border-dashed border-border bg-card p-8 text-center">
          <p className="text-sm text-muted-foreground">
            No audit events recorded for the selected filters.
          </p>
        </div>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Action</TableHead>
              <TableHead>Environment</TableHead>
              <TableHead>Key</TableHead>
              <TableHead>Summary</TableHead>
              <TableHead className="text-right">Timestamp</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {logs.map((log) => (
              <TableRow key={log.id}>
                <TableCell>
                  <Badge variant={ACTION_BADGE[log.action]} className="font-mono text-[11px]">
                    {log.action}
                  </Badge>
                </TableCell>
                <TableCell className="font-mono text-xs">{log.environment}</TableCell>
                <TableCell className="font-mono text-xs font-medium">{log.key}</TableCell>
                <TableCell className="text-xs text-muted-foreground">{log.summary}</TableCell>
                <TableCell className="text-right font-mono text-xs text-muted-foreground tabular-nums">
                  {new Date(log.createdAt).toLocaleString()}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </div>
  );
}
