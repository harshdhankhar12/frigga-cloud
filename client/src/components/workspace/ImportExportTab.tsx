import { useMemo, useState, type ChangeEvent, type FormEvent } from 'react';
import { Download, FileUp, Upload } from 'lucide-react';
import { toast } from 'sonner';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Switch,
  Textarea,
} from '@/components/ui';
import { extractApiErrorMessage } from '@/lib/api';
import { bulkImportVariables, exportEnvFile } from '@/lib/envApi';
import type { EnvironmentName, ProjectSummary } from '@/types/env';

interface ImportExportTabProps {
  project: ProjectSummary;
  onChanged: () => void;
}

export function ImportExportTab({ project, onChanged }: ImportExportTabProps) {
  const [importEnv, setImportEnv] = useState<EnvironmentName>(
    project.environments[0] ?? 'development'
  );
  const [rawText, setRawText] = useState('');
  const [overwrite, setOverwrite] = useState(false);
  const [importing, setImporting] = useState(false);

  const [exportEnv, setExportEnv] = useState<EnvironmentName>(
    project.environments[0] ?? 'development'
  );
  const [exporting, setExporting] = useState(false);

  const previewLines = useMemo(() => {
    return rawText
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => line.length > 0 && !line.startsWith('#')).length;
  }, [rawText]);

  const handleFileUpload = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    setRawText(text);
    toast.success(`Loaded ${file.name}`);
  };

  const handleImport = async (event: FormEvent) => {
    event.preventDefault();
    if (!rawText.trim()) {
      toast.error('Paste .env content or upload a file first');
      return;
    }

    setImporting(true);
    try {
      const result = await bulkImportVariables(project.id, {
        environment: importEnv,
        rawText,
        overwrite,
      });
      toast.success(
        `Imported ${result.totalParsed} keys (${result.created} created, ${result.updated} updated, ${result.skipped} skipped)`
      );
      setRawText('');
      onChanged();
    } catch (error) {
      toast.error(extractApiErrorMessage(error));
    } finally {
      setImporting(false);
    }
  };

  const triggerDownload = (filename: string, content: string) => {
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = filename;
    anchor.click();
    URL.revokeObjectURL(url);
  };

  const handleExport = async (template: boolean) => {
    setExporting(true);
    try {
      const result = await exportEnvFile(project.id, exportEnv, template);
      triggerDownload(result.filename, result.content);
      toast.success(`Downloaded ${result.filename}`);
    } catch (error) {
      toast.error(extractApiErrorMessage(error));
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="grid gap-4 lg:grid-cols-5">
      <Card className="lg:col-span-3">
        <CardHeader>
          <CardTitle>Bulk .env Import</CardTitle>
          <CardDescription>
            Paste raw KEY=VALUE lines or upload a .env file. Sensitive keys are masked automatically.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleImport} className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="w-48">
                <Label className="sr-only">Target environment</Label>
                <Select
                  value={importEnv}
                  onValueChange={(val) => setImportEnv(val as EnvironmentName)}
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

              <label className="inline-flex">
                <input
                  type="file"
                  accept=".env,.txt,text/plain"
                  className="hidden"
                  onChange={(e) => void handleFileUpload(e)}
                />
                <Button type="button" variant="outline" size="sm" asChild>
                  <span>
                    <FileUp className="h-3.5 w-3.5" />
                    Load .env file
                  </span>
                </Button>
              </label>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label htmlFor="env-raw">Environment Payload</Label>
                <Badge variant="secondary" className="font-mono tabular-nums text-[11px]">
                  {previewLines} active lines
                </Badge>
              </div>
              <Textarea
                id="env-raw"
                rows={9}
                className="font-mono text-xs"
                placeholder={'PORT=5000\nMONGODB_URI=mongodb+srv://...\nJWT_SECRET=super_secret'}
                value={rawText}
                onChange={(e) => setRawText(e.target.value)}
              />
            </div>

            <div className="flex items-center justify-between rounded-md border border-border px-3 py-2.5">
              <div>
                <p className="text-sm font-medium">Overwrite existing keys</p>
                <p className="text-xs text-muted-foreground">
                  When disabled, existing keys in {importEnv} are preserved.
                </p>
              </div>
              <Switch checked={overwrite} onCheckedChange={setOverwrite} />
            </div>

            <Button type="submit" disabled={importing}>
              <Upload className="h-3.5 w-3.5" />
              {importing ? 'Importing...' : `Import into ${importEnv}`}
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card className="lg:col-span-2 h-fit">
        <CardHeader>
          <CardTitle>Export Configuration</CardTitle>
          <CardDescription>
            Download a full .env file or a stripped .env.example template for Git.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-1.5">
            <Label>Environment</Label>
            <Select
              value={exportEnv}
              onValueChange={(val) => setExportEnv(val as EnvironmentName)}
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

          <div className="space-y-2">
            <Button
              className="w-full justify-start"
              disabled={exporting}
              onClick={() => void handleExport(false)}
            >
              <Download className="h-3.5 w-3.5" />
              Download .env ({exportEnv})
            </Button>
            <Button
              variant="outline"
              className="w-full justify-start"
              disabled={exporting}
              onClick={() => void handleExport(true)}
            >
              <Download className="h-3.5 w-3.5" />
              Download .env.example (no values)
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
