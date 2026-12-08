import { useState } from "react";
import { ChevronDown, ChevronUp, Trash2 } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { PALETTE, type ChartType, type Dataset } from "@/lib/model";

const ColorPicker = ({ color, onChange }: { color: string; onChange: (c: string) => void }) => (
  <Popover>
    <PopoverTrigger asChild>
      <button
        className="w-8 h-8 rounded-md border border-border shrink-0 cursor-pointer"
        style={{ backgroundColor: color }}
      />
    </PopoverTrigger>
    <PopoverContent className="w-56 p-3" align="start">
      <div className="grid grid-cols-4 gap-2 mb-3">
        {PALETTE.map((p) => (
          <button
            key={p.hex}
            className="w-10 h-10 rounded-md border-2 transition-all"
            style={{
              backgroundColor: p.hex,
              borderColor: color === p.hex ? "hsl(var(--foreground))" : "transparent",
            }}
            onClick={() => onChange(p.hex)}
            title={p.name}
          />
        ))}
      </div>
      <Input
        value={color}
        onChange={(e) => {
          const v = e.target.value;
          if (/^#[0-9A-Fa-f]{0,6}$/.test(v)) onChange(v);
        }}
        placeholder="#HEX"
        className="font-mono text-sm"
      />
    </PopoverContent>
  </Popover>
);

interface Props {
  dataset: Dataset;
  chartType: ChartType;
  xLabels: string[];
  isFirst: boolean;
  onChange: (d: Dataset) => void;
  onRemove: () => void;
  onUpdateLabel: (index: number, label: string) => void;
}

export const DatasetEditor = ({ dataset, chartType, xLabels, isFirst, onChange, onRemove, onUpdateLabel }: Props) => {
  const [open, setOpen] = useState(true);

  const setValue = (index: number, raw: string) => {
    const n = raw === "" ? 0 : parseFloat(raw);
    if (isNaN(n)) return;
    const values = [...dataset.values];
    values[index] = n;
    onChange({ ...dataset, values });
  };

  const isPie = chartType === "pie";
  const total = dataset.values.reduce((a, b) => a + b, 0);

  return (
    <div className="border border-border rounded-lg p-3 bg-card">
      <div className="flex items-center gap-2 mb-2">
        <ColorPicker color={dataset.color} onChange={(color) => onChange({ ...dataset, color })} />
        <Input
          value={dataset.name}
          onChange={(e) => onChange({ ...dataset, name: e.target.value })}
          placeholder="Dataset name"
          className="flex-1 font-medium"
        />
        <Button variant="ghost" size="icon" onClick={() => setOpen(!open)} className="shrink-0">
          {open ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </Button>
        <Button
          variant="ghost"
          size="icon"
          onClick={onRemove}
          className="shrink-0 text-destructive hover:text-destructive"
        >
          <Trash2 className="w-4 h-4" />
        </Button>
      </div>
      {open &&
        (isPie ? (
          <div className="mt-2">
            <label className="text-[10px] text-muted-foreground mb-1 block">Value</label>
            <Input
              type="number"
              value={total}
              onChange={(e) => {
                const n = e.target.value === "" ? 0 : parseFloat(e.target.value);
                if (!isNaN(n)) onChange({ ...dataset, values: [n] });
              }}
              className="h-7 text-xs px-1.5 w-32"
            />
          </div>
        ) : (
          <>
            <div className="flex items-center gap-2 mt-2 mb-2">
              <label className="text-[10px] text-muted-foreground shrink-0">Trend</label>
              <Input
                type="number"
                step="0.1"
                value={dataset.trendPercent}
                onChange={(e) => {
                  const n = e.target.value === "" ? 0 : parseFloat(e.target.value);
                  if (!isNaN(n)) onChange({ ...dataset, trendPercent: n });
                }}
                className="h-7 text-xs px-1.5 w-20"
                placeholder="%"
              />
              <span className="text-[10px] text-muted-foreground">%</span>
            </div>
            <div className="space-y-1.5 mt-2">
              {xLabels.map((label, i) => (
                <div key={i} className="flex items-center gap-2">
                  {isFirst ? (
                    <Input
                      value={label}
                      onChange={(e) => onUpdateLabel(i, e.target.value)}
                      placeholder={`Label ${i + 1}`}
                      className="h-7 text-xs px-1.5 flex-1"
                    />
                  ) : (
                    <span className="text-xs text-muted-foreground truncate flex-1 px-1.5">
                      {label || `Point ${i + 1}`}
                    </span>
                  )}
                  <Input
                    type="number"
                    value={dataset.values[i] ?? 0}
                    onChange={(e) => setValue(i, e.target.value)}
                    className="h-7 text-xs px-1.5 w-24"
                    placeholder="Value"
                  />
                </div>
              ))}
            </div>
          </>
        ))}
    </div>
  );
};
