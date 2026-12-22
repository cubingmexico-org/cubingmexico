"use client";

import {
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
} from "recharts";
import {
  buildWinShareData,
  ODDS_SERIES_COLORS,
} from "@/components/charts/overlay-chart-data";

interface WinShareDonutProps {
  results: ReadonlyArray<{ name: string; winProbability: number }>;
  maxSlices?: number;
  title?: string;
  height?: number;
}

/** Share of the simulated race wins across the competitors. */
export function WinShareDonut({
  results,
  maxSlices = 8,
  title,
  height = 260,
}: WinShareDonutProps) {
  const data = buildWinShareData(results, maxSlices);

  if (data.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        Sin probabilidades de victoria que mostrar.
      </p>
    );
  }

  return (
    <div className="w-full space-y-2">
      {title && <h4 className="text-sm font-medium">{title}</h4>}
      <div style={{ width: "100%", height }}>
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={data}
              dataKey="value"
              nameKey="name"
              innerRadius="55%"
              outerRadius="80%"
              paddingAngle={1}
              isAnimationActive={false}
            >
              {data.map((slice, index) => (
                <Cell
                  key={slice.name}
                  fill={
                    slice.name === "Resto"
                      ? "#94a3b8"
                      : ODDS_SERIES_COLORS[index % ODDS_SERIES_COLORS.length]
                  }
                />
              ))}
            </Pie>
            <Tooltip formatter={(value) => `${Number(value).toFixed(2)}%`} />
            <Legend />
          </PieChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
