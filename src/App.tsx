import { useCallback, useMemo, useRef, useState } from "react";
import { toPng } from "html-to-image";
import { AlertCircle, Check, Download, FolderOpen, Loader2, Plus } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { DatasetEditor } from "@/components/DatasetEditor";
import { ChartPreview } from "@/components/ChartPreview";
import {
  ConfirmDialog,
  PromptDialog,
  SaveTemplateDialog,
  TemplatesDialog,
  WorkspaceBar,
  type SaveTemplateOptions,
} from "@/components/Workspace";
import {
  cloneConfig,
  configFromTemplate,
  makeDataset,
  newChart,
  uid,
  type AppData,
  type ChartConfig,
  type ChartType,
  type Dataset,
} from "@/lib/model";
import { desktop, usePersistentData, type SaveStatus } from "@/lib/persistence";

const fieldLabel = "text-xs font-medium text-muted-foreground mb-1.5 block";

const SaveIndicator = ({ status }: { status: SaveStatus }) => {
  if (status.state === "saving")
    return (
      <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <Loader2 className="w-3.5 h-3.5 animate-spin" /> Saving…
      </span>
    );
  if (status.state === "error")
    return (
      <span className="flex items-center gap-1.5 text-xs text-destructive" title={status.message}>
        <AlertCircle className="w-3.5 h-3.5" /> Not saved: {status.message}
      </span>
    );
  if (status.state === "saved")
    return (
      <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <Check className="w-3.5 h-3.5 text-emerald-500" /> All changes saved
      </span>
    );
  return (
    <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
      <Check className="w-3.5 h-3.5" /> Changes save automatically
    </span>
  );
};

type DialogState =
  | null
  | "newProject"
  | "renameProject"
  | "deleteProject"
  | "saveTemplate"
  | "templates";

export default function App() {
  const { data, setData, status } = usePersistentData();
  if (!data) return <div className="min-h-screen bg-background" />;
  return <Editor data={data} setData={setData} status={status} />;
}

function Editor({
  data,
  setData,
  status,
}: {
  data: AppData;
  setData: (fn: (d: AppData) => AppData) => void;
  status: SaveStatus;
}) {
  const [dialog, setDialog] = useState<DialogState>(null);
  const [exportNote, setExportNote] = useState<string | null>(null);
  const previewRef = useRef<HTMLDivElement>(null);

  const project = data.projects.find((p) => p.id === data.activeProjectId) ?? data.projects[0];
  const charts = useMemo(
    () => data.charts.filter((c) => c.projectId === project.id).sort((a, b) => b.updatedAt - a.updatedAt),
    [data.charts, project.id],
  );
  const activeChart = charts.find((c) => c.id === data.activeChartByProject[project.id]) ?? charts[0];
  const templates = useMemo(
    () =>
      data.templates
        .filter((t) => t.projectId === null || t.projectId === project.id)
        .sort((a, b) => a.name.localeCompare(b.name)),
    [data.templates, project.id],
  );

  const config = activeChart.config;
  const { title, chartType, centerSubtext, showTrend, comparisonText, xLabels, datasets } = config;

  /* ---------- chart edits (every edit is auto-saved) ---------- */

  const update = useCallback(
    (fn: (c: ChartConfig) => ChartConfig) => {
      const id = activeChart.id;
      setData((d) => ({
        ...d,
        charts: d.charts.map((c) => (c.id === id ? { ...c, config: fn(c.config), updatedAt: Date.now() } : c)),
      }));
    },
    [activeChart.id, setData],
  );

  const set = <K extends keyof ChartConfig>(key: K, value: ChartConfig[K]) => update((c) => ({ ...c, [key]: value }));

  const addDataset = () => update((c) => ({ ...c, datasets: [...c.datasets, makeDataset(c.datasets.length, c.xLabels.length)] }));
  const updateDataset = (id: string, next: Dataset) =>
    update((c) => ({ ...c, datasets: c.datasets.map((d) => (d.id === id ? next : d)) }));
  const removeDataset = (id: string) => update((c) => ({ ...c, datasets: c.datasets.filter((d) => d.id !== id) }));
  const updateLabel = (i: number, label: string) =>
    update((c) => {
      const xLabels = [...c.xLabels];
      xLabels[i] = label;
      return { ...c, xLabels };
    });
  const setPointCount = (n: number) => {
    if (n < 1 || isNaN(n)) return;
    update((c) => ({
      ...c,
      xLabels:
        n > c.xLabels.length
          ? [...c.xLabels, ...Array.from({ length: n - c.xLabels.length }, (_, i) => `Point ${c.xLabels.length + i + 1}`)]
          : c.xLabels.slice(0, n),
      datasets: c.datasets.map((d) =>
        n > d.values.length
          ? { ...d, values: [...d.values, ...Array(n - d.values.length).fill(0)] }
          : { ...d, values: d.values.slice(0, n) },
      ),
    }));
  };

  /* ---------- projects ---------- */

  const selectProject = (id: string) => setData((d) => ({ ...d, activeProjectId: id }));

  const createProject = (name: string) =>
    setData((d) => {
      const p = { id: uid(), name, defaultTemplateId: null, createdAt: Date.now() };
      const c = newChart(p.id, configFromTemplate(null));
      return {
        ...d,
        projects: [...d.projects, p],
        charts: [...d.charts, c],
        activeProjectId: p.id,
        activeChartByProject: { ...d.activeChartByProject, [p.id]: c.id },
      };
    });

  const renameProject = (name: string) =>
    setData((d) => ({ ...d, projects: d.projects.map((p) => (p.id === project.id ? { ...p, name } : p)) }));

  const deleteProject = () =>
    setData((d) => {
      const projects = d.projects.filter((p) => p.id !== project.id);
      if (projects.length === 0) return d;
      const { [project.id]: _, ...activeChartByProject } = d.activeChartByProject;
      return {
        ...d,
        projects,
        charts: d.charts.filter((c) => c.projectId !== project.id),
        templates: d.templates.filter((t) => t.projectId !== project.id),
        activeProjectId: projects[0].id,
        activeChartByProject,
      };
    });

  /* ---------- templates ---------- */

  const saveTemplate = (o: SaveTemplateOptions) =>
    setData((d) => {
      const t = {
        id: uid(),
        name: o.name,
        projectId: o.allProjects ? null : project.id,
        includesValues: o.includeValues,
        config: cloneConfig(config, o.includeValues),
        createdAt: Date.now(),
      };
      return {
        ...d,
        templates: [...d.templates, t],
      };
    });

  const applyTemplate = (id: string) => {
    const t = data.templates.find((x) => x.id === id);
    if (t) update(() => cloneConfig(t.config, true));
  };

  const renameTemplate = (id: string, name: string) =>
    setData((d) => ({ ...d, templates: d.templates.map((t) => (t.id === id ? { ...t, name } : t)) }));

  const deleteTemplate = (id: string) =>
    setData((d) => ({
      ...d,
      templates: d.templates.filter((t) => t.id !== id),
    }));

  const toggleScope = (id: string) =>
    setData((d) => ({
      ...d,
      templates: d.templates.map((t) => (t.id === id ? { ...t, projectId: t.projectId === null ? project.id : null } : t)),
    }));

  /* ---------- export ---------- */

  const downloadPng = useCallback(async () => {
    if (!previewRef.current) return;
    const dataUrl = await toPng(previewRef.current, { pixelRatio: 2 });
    const fileName = `${title || "chart"}.png`.replace(/[\\/:*?"<>|]/g, "_");
    const bridge = desktop();
    if (bridge) {
      const r = await bridge.savePng(dataUrl, fileName);
      if (r.ok && r.path) {
        setExportNote(`Saved to ${r.path}`);
        window.setTimeout(() => setExportNote(null), 6000);
      }
    } else {
      const a = document.createElement("a");
      a.download = fileName;
      a.href = dataUrl;
      a.click();
    }
  }, [title]);

  return (
    <div className="min-h-screen bg-background p-4 md:p-8">
      <div className="max-w-[1400px] mx-auto">
        <header className="mb-6 flex items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-foreground">Chart Generator</h1>
            <p className="text-sm text-muted-foreground mt-1">Create and export custom charts</p>
          </div>
          <div className="flex items-center gap-3 pt-1">
            <SaveIndicator status={status} />
            {desktop() && (
              <Button variant="ghost" size="sm" className="gap-1.5 text-muted-foreground" onClick={() => desktop()?.openDataDir()}>
                <FolderOpen className="w-3.5 h-3.5" /> Data folder
              </Button>
            )}
          </div>
        </header>

        <WorkspaceBar
          projects={data.projects}
          project={project}
          templateCount={templates.length}
          onSelectProject={selectProject}
          onNewProject={() => setDialog("newProject")}
          onRenameProject={() => setDialog("renameProject")}
          onDeleteProject={() => setDialog("deleteProject")}
          onOpenTemplates={() => setDialog("templates")}
          onSaveTemplate={() => setDialog("saveTemplate")}
        />

        <div className="grid grid-cols-1 lg:grid-cols-[380px_1fr] gap-6">
          <div className="space-y-4 order-2 lg:order-1">
            <div className="bg-card rounded-xl border border-border shadow-sm p-4 space-y-4">
              <div>
                <Label className={fieldLabel}>Chart Title</Label>
                <Input value={title} onChange={(e) => set("title", e.target.value)} placeholder="Chart title" />
              </div>
              {chartType === "pie" && (
                <div>
                  <Label className={fieldLabel}>Center Subtext</Label>
                  <Input value={centerSubtext} onChange={(e) => set("centerSubtext", e.target.value)} placeholder="Total" />
                </div>
              )}
              <div>
                <Label className={fieldLabel}>Chart Type</Label>
                <Select value={chartType} onValueChange={(v) => set("chartType", v as ChartType)}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="line">Line Chart</SelectItem>
                    <SelectItem value="bar">Bar Chart</SelectItem>
                    <SelectItem value="pie">Pie Chart</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              {chartType !== "pie" && (
                <>
                  <div className="flex items-center justify-between">
                    <Label className="text-xs font-medium text-muted-foreground">Enable Trend Indicators</Label>
                    <Switch checked={showTrend} onCheckedChange={(v) => set("showTrend", v)} />
                  </div>
                  {showTrend && (
                    <div>
                      <Label className={fieldLabel}>Comparison Text</Label>
                      <Input
                        value={comparisonText}
                        onChange={(e) => set("comparisonText", e.target.value)}
                        placeholder="e.g. last day"
                      />
                    </div>
                  )}
                  <div>
                    <Label className={fieldLabel}>Number of Data Points</Label>
                    <Input
                      type="number"
                      min={1}
                      value={xLabels.length}
                      onChange={(e) => setPointCount(parseInt(e.target.value))}
                      placeholder="Number of data points"
                    />
                  </div>
                </>
              )}
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-foreground">Datasets ({datasets.length})</h3>
                <Button size="sm" onClick={addDataset} className="gap-1">
                  <Plus className="w-3.5 h-3.5" /> Add
                </Button>
              </div>
              <div className="space-y-3 max-h-[60vh] overflow-y-auto pr-1">
                {datasets.map((d, i) => (
                  <DatasetEditor
                    key={d.id}
                    dataset={d}
                    chartType={chartType}
                    xLabels={xLabels}
                    isFirst={i === 0}
                    onChange={(next) => updateDataset(d.id, next)}
                    onRemove={() => removeDataset(d.id)}
                    onUpdateLabel={updateLabel}
                  />
                ))}
              </div>
            </div>
          </div>

          <div className="space-y-4 order-1 lg:order-2">
            <ChartPreview
              ref={previewRef}
              title={title}
              datasets={datasets}
              xLabels={xLabels}
              chartType={chartType}
              centerSubtext={centerSubtext}
              showTrend={showTrend}
              comparisonText={comparisonText}
            />
            <div className="flex items-center justify-end gap-3">
              {exportNote && <span className="text-xs text-muted-foreground truncate">{exportNote}</span>}
              <Button onClick={downloadPng} className="gap-2">
                <Download className="w-4 h-4" /> Download PNG
              </Button>
            </div>
          </div>
        </div>
      </div>

      <PromptDialog
        open={dialog === "newProject"}
        title="New project"
        label="Project name"
        initial=""
        confirmText="Create project"
        onClose={() => setDialog(null)}
        onSubmit={createProject}
      />
      <PromptDialog
        open={dialog === "renameProject"}
        title="Rename project"
        label="Project name"
        initial={project.name}
        confirmText="Rename"
        onClose={() => setDialog(null)}
        onSubmit={renameProject}
      />
      <ConfirmDialog
        open={dialog === "deleteProject"}
        title="Delete project?"
        message={`“${project.name}” and its chart will be deleted, along with templates that belong only to this project. Templates shared with all projects are kept.`}
        confirmText="Delete project"
        onClose={() => setDialog(null)}
        onConfirm={deleteProject}
      />
      <SaveTemplateDialog
        open={dialog === "saveTemplate"}
        initialName={title ? `${title} template` : "New template"}
        projectName={project.name}
        onClose={() => setDialog(null)}
        onSave={saveTemplate}
      />
      <TemplatesDialog
        open={dialog === "templates"}
        project={project}
        templates={templates}
        onClose={() => setDialog(null)}
        onApply={applyTemplate}
        onRename={renameTemplate}
        onDelete={deleteTemplate}
        onToggleScope={toggleScope}
      />
    </div>
  );
}
