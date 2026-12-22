"use client";

import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  buildOverlayData,
  ODDS_SERIES_COLORS,
  type OverlaySeriesInput,
} from "@/components/charts/overlay-chart-data";
import { formatTimeLabel } from "@/components/charts/SolveHistogram";

interface OverlayHistogramProps {
  series: ReadonlyArray<OverlaySeriesInput>;
  isFmc?: boolean;
  title?: string;
  height?: number;
}

/** Simulated average distributions of several competitors on one chart. */
export function OverlayHistogram({
  series,
  isFmc = false,
  title,
  height = 260,
}: OverlayHistogramProps) {
  const data = buildOverlayData(series);

  if (data.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        No hay suficientes resoluciones para comparar distribuciones.
      </p>
    );
  }

  return (
    <div className="w-full space-y-2">
      {title && <h4 className="text-sm font-medium">{title}</h4>}
      <div style={{ width: "100%", height }}>
        <ResponsiveContainer width="100%" height="100%">
          <LineChart
            data={data}
            margin={{ top: 8, right: 12, left: 0, bottom: 8 }}
          >
            <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
            <XAxis
              dataKey="value"
              tick={{ fontSize: 11 }}
              interval="preserveStartEnd"
              tickFormatter={(value: number) => formatTimeLabel(value, isFmc)}
            />
            <YAxis
              tick={{ fontSize: 11 }}
              tickFormatter={(v: number) => `${v}%`}
              width={42}
            />
            <Tooltip
              formatter={(value, name) => [
                `${Number(value).toFixed(2)}%`,
                series.find((s) => s.id === name)?.name ?? String(name),
              ]}
              labelFormatter={(label) =>
                isFmc
                  ? `${formatTimeLabel(Number(label), true)} movs`
                  : `${formatTimeLabel(Number(label), false)} s`
              }
            />
            <Legend
              formatter={(value: string) =>
                series.find((s) => s.id === value)?.name ?? value
              }
            />
            {series.map((s, index) => (
              <Line
                key={s.id}
                type="monotone"
                dataKey={s.id}
                name={s.id}
                stroke={ODDS_SERIES_COLORS[index % ODDS_SERIES_COLORS.length]}
                strokeWidth={2}
                dot={false}
                isAnimationActive={false}
              />
            ))}
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
