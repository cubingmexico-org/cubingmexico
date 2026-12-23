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

export interface RankHistoryDatum {
  date: string;
  nationalRank: number;
  stateRank: number | null;
}

interface RankHistoryChartProps {
  data: ReadonlyArray<RankHistoryDatum>;
  height?: number;
}

export function RankHistoryChart({
  data,
  height = 240,
}: RankHistoryChartProps) {
  if (data.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        Aún no hay historial de ranking suficiente para este evento.
      </p>
    );
  }

  const hasStateRank = data.some((d) => d.stateRank !== null);

  return (
    <div className="space-y-1">
      <div className="w-full" style={{ height }}>
        <ResponsiveContainer width="100%" height="100%">
          <LineChart
            data={[...data]}
            margin={{ top: 10, right: 16, left: 0, bottom: 8 }}
          >
            <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
            <XAxis dataKey="date" tick={{ fontSize: 11 }} />
            <YAxis
              reversed
              allowDecimals={false}
              tick={{ fontSize: 11 }}
              tickFormatter={(v: number) => `#${v}`}
              width={48}
            />
            <Tooltip
              formatter={(value) => `#${String(value)}`}
              contentStyle={{
                backgroundColor: "var(--popover)",
                borderColor: "var(--border)",
                borderRadius: 8,
                color: "var(--popover-foreground)",
              }}
              labelStyle={{ color: "var(--muted-foreground)" }}
            />
            <Legend />
            <Line
              type="monotone"
              dataKey="nationalRank"
              name="Ranking Nacional (NR)"
              stroke="#10b981"
              strokeWidth={2}
              dot={{ r: 2 }}
            />
            {hasStateRank && (
              <Line
                type="monotone"
                dataKey="stateRank"
                name="Ranking Estatal (SR)"
                stroke="#3b82f6"
                strokeWidth={2}
                dot={{ r: 2 }}
                connectNulls
              />
            )}
          </LineChart>
        </ResponsiveContainer>
      </div>
      {data.length < 2 && (
        <p className="text-xs text-muted-foreground">
          El historial se registra desde {data[0]!.date}.
        </p>
      )}
    </div>
  );
}
