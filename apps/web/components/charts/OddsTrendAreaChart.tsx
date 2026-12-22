"use client";

import {
  Area,
  AreaChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { OddsHistoryPoint } from "@workspace/shared/odds";

const SERIES_COLORS = [
  "#10b981",
  "#3b82f6",
  "#f59e0b",
  "#ec4899",
  "#8b5cf6",
  "#06b6d4",
];

interface OddsTrendAreaChartProps {
  history: ReadonlyArray<OddsHistoryPoint>;
  metric?: "win" | "podium";
  maxSeries?: number;
  height?: number;
}

export function OddsTrendAreaChart({
  history,
  metric = "win",
  maxSeries = 6,
  height = 280,
}: OddsTrendAreaChartProps) {
  if (history.length === 0) return null;

  const latest = history[history.length - 1]!;
  const topCompetitors = [...latest.competitors]
    .sort((a, b) =>
      metric === "win"
        ? b.winProbability - a.winProbability
        : b.podiumProbability - a.podiumProbability,
    )
    .slice(0, maxSeries);

  const data = history.map((point) => {
    const row: Record<string, string | number> = {
      date: point.date.slice(0, 7),
    };
    for (const comp of topCompetitors) {
      const found = point.competitors.find((c) => c.id === comp.id);
      const prob = found
        ? metric === "win"
          ? found.winProbability
          : found.podiumProbability
        : 0;
      row[comp.id] = Number((prob * 100).toFixed(1));
    }
    return row;
  });

  return (
    <div className="w-full" style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart
          data={data}
          margin={{ top: 10, right: 16, left: 0, bottom: 8 }}
        >
          <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
          <XAxis dataKey="date" tick={{ fontSize: 11 }} />
          <YAxis
            tick={{ fontSize: 11 }}
            tickFormatter={(v: number) => `${v}%`}
            domain={[0, 100]}
            width={44}
          />
          <Tooltip formatter={(value) => `${Number(value).toFixed(1)}%`} />
          <Legend />
          {topCompetitors.map((comp, idx) => {
            const color = SERIES_COLORS[idx % SERIES_COLORS.length]!;
            return (
              <Area
                key={comp.id}
                type="monotone"
                dataKey={comp.id}
                name={comp.name}
                stackId={metric === "win" ? "1" : undefined}
                stroke={color}
                fill={color}
                fillOpacity={metric === "win" ? 0.55 : 0.2}
              />
            );
          })}
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
