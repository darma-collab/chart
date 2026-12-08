import { forwardRef } from "react";
import { MoveRight, TrendingDown, TrendingUp } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { ChartType, Dataset } from "@/lib/model";

const StatCard = ({ dataset, showTrend, comparisonText }: { dataset: Dataset; showTrend: boolean; comparisonText: string }) => {
  const total = dataset.values.reduce((a, b) => a + b, 0).toLocaleString("de-DE");
  const flat = dataset.trendPercent === 0;
  const up = dataset.trendPercent >= 0;
  const tone = flat ? "text-muted-foreground" : up ? "text-emerald-500" : "text-red-500";
  return (
    <div
      className="flex-shrink-0 min-w-[180px] flex-1 rounded-lg border-t-[3px] border border-border bg-card p-4"
      style={{ borderTopColor: dataset.color }}
    >
      <div className="flex items-center gap-2 mb-1">
        <span className="w-3 h-3 rounded-sm inline-block" style={{ backgroundColor: dataset.color }} />
        <span className="text-sm font-medium text-muted-foreground">{dataset.name || "Untitled"}</span>
      </div>
      <p className="text-[28px] font-extralight text-card-foreground tracking-tight">{total}</p>
      {showTrend && (
        <div className="flex items-center gap-1 mt-1 text-xs text-muted-foreground">
          {flat ? (
            <MoveRight className={`w-3 h-3 ${tone}`} />
          ) : up ? (
            <TrendingUp className={`w-3 h-3 ${tone}`} />
          ) : (
            <TrendingDown className={`w-3 h-3 ${tone}`} />
          )}
          <span className={tone}>{dataset.trendPercent.toString().replace(/-/g, "")}%</span>
          <span>than {comparisonText}</span>
        </div>
      )}
    </div>
  );
};

const compact = (n: number) =>
  n >= 1e9
    ? `${(n / 1e9).toFixed(3)}B`
    : n >= 1e6
      ? `${(n / 1e6).toFixed(3)}M`
      : n >= 1e4
        ? `${(n / 1e3).toFixed(1)}K`
        : n.toLocaleString();

const LEGEND_COLUMN_SIZE = 3;

const DonutChart = ({ title, datasets, centerSubtext }: { title: string; datasets: Dataset[]; centerSubtext: string }) => {
  const slices = datasets.map((d) => ({
    name: d.name || "Untitled",
    value: d.values.reduce((a, b) => a + b, 0),
    color: d.color,
  }));
  const total = slices.reduce((a, s) => a + s.value, 0);
  const columns: (typeof slices)[] = [];
  for (let i = 0; i < slices.length; i += LEGEND_COLUMN_SIZE) columns.push(slices.slice(i, i + LEGEND_COLUMN_SIZE));

  return (
    <div className="flex flex-col">
      {title && <h2 className="text-lg font-semibold text-card-foreground mb-4">{title}</h2>}
      <div className="flex items-center gap-8 justify-center w-fit mx-auto">
        <div className="relative w-[240px] h-[240px] shrink-0">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={slices}
                cx="50%"
                cy="50%"
                innerRadius="85%"
                outerRadius="100%"
                paddingAngle={1}
                dataKey="value"
                stroke="white"
                strokeWidth={2}
              >
                {slices.map((s, i) => (
                  <Cell key={i} fill={s.color} />
                ))}
              </Pie>
            </PieChart>
          </ResponsiveContainer>
          <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
            <span className="text-[40px] font-extralight text-card-foreground tracking-tight">{compact(total)}</span>
            <span className="text-xs text-muted-foreground mt-0.5">{centerSubtext}</span>
          </div>
        </div>
        <div className="flex gap-6 w-fit">
          {columns.map((col, ci) => (
            <div key={ci} className="flex flex-col gap-4">
              {col.map((s, i) => {
                const pct = total > 0 ? Math.round((s.value / total) * 100) : 0;
                return (
                  <div key={i} className="flex flex-col gap-0.5">
                    <span className="text-xs font-medium text-muted-foreground">{s.name}</span>
                    <div className="flex items-center gap-2">
                      <span className="w-3 h-3 rounded-full inline-block shrink-0" style={{ backgroundColor: s.color }} />
                      <span className="text-2xl font-extralight text-card-foreground">{pct}%</span>
                    </div>
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

const GRID = "hsl(220 13% 91%)";
const TICK = "hsl(220 9% 46%)";
const tooltipStyle = {
  backgroundColor: "white",
  border: "1px solid hsl(220 13% 91%)",
  borderRadius: "8px",
  boxShadow: "0 4px 12px rgba(0,0,0,0.08)",
  fontSize: "12px",
};
const margin = { top: 5, right: 10, left: -10, bottom: 5 };

interface Props {
  title: string;
  datasets: Dataset[];
  xLabels: string[];
  chartType: ChartType;
  centerSubtext: string;
  showTrend: boolean;
  comparisonText: string;
}

export const ChartPreview = forwardRef<HTMLDivElement, Props>(
  ({ title, datasets, xLabels, chartType, centerSubtext, showTrend, comparisonText }, ref) => {
    const rows = xLabels.map((name, i) => {
      const row: Record<string, string | number> = { name };
      datasets.forEach((d) => (row[d.id] = d.values[i] ?? 0));
      return row;
    });

    const axes = [
      <CartesianGrid key="g" strokeDasharray="3 3" stroke={GRID} vertical={false} />,
      <XAxis
        key="x"
        dataKey="name"
        tick={{ fontSize: 10, fill: TICK }}
        axisLine={{ stroke: GRID }}
        tickLine={false}
        interval={0}
        angle={-45}
        textAnchor="end"
        height={60}
      />,
      <YAxis key="y" tick={{ fontSize: 11, fill: TICK }} axisLine={false} tickLine={false} />,
      <Tooltip key="t" contentStyle={tooltipStyle} />,
    ];

    return (
      <div
        ref={ref}
        className={`bg-card rounded-xl border border-border shadow-sm p-6 inline-block ${chartType === "pie" ? "" : "min-w-full"}`}
      >
        {chartType === "pie" ? (
          <DonutChart title={title} datasets={datasets} centerSubtext={centerSubtext} />
        ) : (
          <>
            {title && <h2 className="text-lg font-semibold text-card-foreground mb-4">{title}</h2>}
            {datasets.length > 0 && (
              <div className="flex gap-3 mb-5 overflow-x-auto pb-1 flex-wrap">
                {datasets.map((d) => (
                  <StatCard key={d.id} dataset={d} showTrend={showTrend} comparisonText={comparisonText} />
                ))}
              </div>
            )}
            <div className="w-full -ml-1" style={{ height: 350 }}>
              <ResponsiveContainer width="100%" height="100%">
                {chartType === "bar" ? (
                  <BarChart data={rows} margin={margin}>
                    {axes}
                    {datasets.map((d) => (
                      <Bar key={d.id} dataKey={d.id} name={d.name || "Untitled"} fill={d.color} radius={[3, 3, 0, 0]} />
                    ))}
                  </BarChart>
                ) : (
                  <LineChart data={rows} margin={margin}>
                    {axes}
                    {datasets.map((d) => (
                      <Line
                        key={d.id}
                        type="linear"
                        dataKey={d.id}
                        name={d.name || "Untitled"}
                        stroke={d.color}
                        strokeWidth={2}
                        dot={false}
                        activeDot={{ r: 4, strokeWidth: 0 }}
                      />
                    ))}
                  </LineChart>
                )}
              </ResponsiveContainer>
            </div>
          </>
        )}
      </div>
    );
  },
);
ChartPreview.displayName = "ChartPreview";
