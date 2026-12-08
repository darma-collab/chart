export type ChartType = "line" | "bar" | "pie";

export interface Dataset {
  id: string;
  name: string;
  color: string;
  values: number[];
  trendPercent: number;
}

export interface ChartConfig {
  title: string;
  chartType: ChartType;
  centerSubtext: string;
  showTrend: boolean;
  comparisonText: string;
  xLabels: string[];
  datasets: Dataset[];
}

export interface SavedChart {
  id: string;
  projectId: string;
  config: ChartConfig;
  createdAt: number;
  updatedAt: number;
}

export interface Template {
  id: string;
  name: string;
  /** null = available in every project */
  projectId: string | null;
  includesValues: boolean;
  config: ChartConfig;
  createdAt: number;
}

export interface Project {
  id: string;
  name: string;
  defaultTemplateId: string | null;
  createdAt: number;
}

export interface AppData {
  version: 1;
  projects: Project[];
  charts: SavedChart[];
  templates: Template[];
  activeProjectId: string;
  activeChartByProject: Record<string, string>;
}

export const PALETTE = [
  { name: "Primary", hex: "#377DFF" },
  { name: "Secondary", hex: "#00E9D5" },
  { name: "Red", hex: "#F82534" },
  { name: "Yellow", hex: "#FFCC00" },
  { name: "Green", hex: "#30D158" },
  { name: "Purple", hex: "#643CC1" },
  { name: "Orange", hex: "#FF9500" },
  { name: "Blue", hex: "#32ADE6" },
];

export const uid = () =>
  Date.now().toString(36) + Math.random().toString(36).slice(2, 10);

export const makeDataset = (index: number, points: number): Dataset => ({
  id: uid(),
  name: `Dataset ${index + 1}`,
  color: PALETTE[index % PALETTE.length].hex,
  values: Array.from({ length: points }, () => Math.floor(Math.random() * 80 + 20)),
  trendPercent: 2.5,
});

/** Same defaults as the original web app. */
export const defaultConfig = (): ChartConfig => ({
  title: "Mention",
  chartType: "line",
  centerSubtext: "Total",
  showTrend: true,
  comparisonText: "last day",
  xLabels: ["Point 1", "Point 2", "Point 3"],
  datasets: [makeDataset(0, 3), makeDataset(1, 3), makeDataset(2, 3)],
});

/** Deep copy with fresh dataset ids; optionally zero out values. */
export const cloneConfig = (c: ChartConfig, keepValues = true): ChartConfig => ({
  ...c,
  xLabels: [...c.xLabels],
  datasets: c.datasets.map((d) => ({
    ...d,
    id: uid(),
    values: keepValues ? [...d.values] : d.values.map(() => 0),
  })),
});

export const newChart = (projectId: string, config: ChartConfig): SavedChart => {
  const now = Date.now();
  return { id: uid(), projectId, config, createdAt: now, updatedAt: now };
};

export const configFromTemplate = (t: Template | undefined | null): ChartConfig =>
  t ? cloneConfig(t.config, true) : defaultConfig();

export const initialData = (): AppData => {
  const project: Project = {
    id: uid(),
    name: "My Project",
    defaultTemplateId: null,
    createdAt: Date.now(),
  };
  const chart = newChart(project.id, defaultConfig());
  return {
    version: 1,
    projects: [project],
    charts: [chart],
    templates: [],
    activeProjectId: project.id,
    activeChartByProject: { [project.id]: chart.id },
  };
};

export const chartLabel = (c: SavedChart) => c.config.title.trim() || "Untitled chart";

export const describeConfig = (c: ChartConfig) => {
  const type = c.chartType === "line" ? "Line" : c.chartType === "bar" ? "Bar" : "Pie";
  const ds = `${c.datasets.length} dataset${c.datasets.length === 1 ? "" : "s"}`;
  return c.chartType === "pie" ? `${type} · ${ds}` : `${type} · ${ds} · ${c.xLabels.length} points`;
};

export const formatTime = (ts: number) => {
  const d = new Date(ts);
  const sameDay = new Date().toDateString() === d.toDateString();
  return sameDay
    ? d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
    : d.toLocaleDateString([], { day: "numeric", month: "short", year: "numeric" });
};

/** Repairs anything missing or malformed in loaded data so the UI can trust it. */
export const normalize = (raw: unknown): AppData => {
  const d = raw as Partial<AppData> | null;
  if (!d || !Array.isArray(d.projects) || d.projects.length === 0) return initialData();
  const data: AppData = {
    version: 1,
    projects: d.projects,
    charts: Array.isArray(d.charts) ? d.charts : [],
    templates: Array.isArray(d.templates) ? d.templates : [],
    activeProjectId: d.activeProjectId ?? d.projects[0].id,
    activeChartByProject: d.activeChartByProject ?? {},
  };
  if (!data.projects.some((p) => p.id === data.activeProjectId)) {
    data.activeProjectId = data.projects[0].id;
  }
  for (const p of data.projects) {
    if (!data.charts.some((c) => c.projectId === p.id)) {
      const tpl = data.templates.find((t) => t.id === p.defaultTemplateId);
      data.charts.push(newChart(p.id, configFromTemplate(tpl)));
    }
  }
  return data;
};
