"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { HistogramBin } from "@workspace/shared/odds";

interface SolveHistogramProps {
  bins: ReadonlyArray<HistogramBin>;
  isFmc?: boolean;
  title?: string;
  height?: number;
}

export function formatTimeLabel(value: number, isFmc: boolean): string {
  if (isFmc) return `${(value / 100).toFixed(0)}`;
  const seconds = value / 100;
  if (seconds >= 60) {
    const mins = Math.floor(seconds / 60);
    const rem = (seconds % 60).toFixed(1).padStart(4, "0");
    return `${mins}:${rem}`;
  }
  return seconds.toFixed(1);
}

export function SolveHistogram({
  bins,
  isFmc = false,
  title,
  height = 220,
}: SolveHistogramProps) {
  if (bins.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        No hay suficientes resoluciones para mostrar la distribución.
      </p>
    );
  }

  const data = bins.map((bin) => ({
    label: formatTimeLabel(bin.value, isFmc),
    pct: Number((bin.probability * 100).toFixed(2)),
  }));

  return (
    <div className="w-full space-y-2">
      {title && <h4 className="text-sm font-medium">{title}</h4>}
      <div style={{ width: "100%", height }}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={data}
            margin={{ top: 8, right: 12, left: 0, bottom: 8 }}
          >
            <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
            <XAxis
              dataKey="label"
              tick={{ fontSize: 11 }}
              interval="preserveStartEnd"
            />
            <YAxis
              tick={{ fontSize: 11 }}
              tickFormatter={(v: number) => `${v}%`}
              width={42}
            />
            <Tooltip
              formatter={(value) => [
                `${Number(value).toFixed(2)}%`,
                "Probabilidad",
              ]}
              labelFormatter={(label) =>
                isFmc ? `${String(label)} movs` : `${String(label)} s`
              }
            />
            <Bar
              dataKey="pct"
              fill="var(--color-primary, #10b981)"
              radius={[3, 3, 0, 0]}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
