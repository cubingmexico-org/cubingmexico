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

interface RankProbabilityChartProps {
  rankProbabilities: ReadonlyArray<number>;
  competitorName: string;
  height?: number;
}

export function RankProbabilityChart({
  rankProbabilities,
  competitorName,
  height = 200,
}: RankProbabilityChartProps) {
  const data = rankProbabilities
    .map((p, idx) => ({
      rank: `#${idx + 1}`,
      pct: Number((p * 100).toFixed(2)),
    }))
    .filter((d) => d.pct >= 0.1);

  if (data.length === 0) {
    return null;
  }

  return (
    <div className="w-full space-y-2">
      <h4 className="text-sm font-medium">
        Distribución de posiciones — {competitorName}
      </h4>
      <div style={{ width: "100%", height }}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={data}
            margin={{ top: 8, right: 12, left: 0, bottom: 8 }}
          >
            <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
            <XAxis dataKey="rank" tick={{ fontSize: 11 }} />
            <YAxis
              tick={{ fontSize: 11 }}
              tickFormatter={(v: number) => `${v}%`}
              width={42}
            />
            <Tooltip
              formatter={(value) => [
                `${Number(value).toFixed(1)}%`,
                "Probabilidad",
              ]}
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
