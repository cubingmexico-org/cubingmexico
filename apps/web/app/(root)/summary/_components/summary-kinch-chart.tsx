"use client";

import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@workspace/ui/components/chart";

const chartConfig = {
  kinch: {
    label: "Kinch overall",
    color: "var(--chart-1)",
  },
} satisfies ChartConfig;

export function SummaryKinchChart({
  beforeLabel,
  year,
  kinchBefore,
  kinchAfter,
}: {
  beforeLabel: string;
  year: number;
  kinchBefore: number;
  kinchAfter: number;
}) {
  if (kinchBefore <= 0 && kinchAfter <= 0) return null;

  const data = [
    { period: beforeLabel, kinch: Number(kinchBefore.toFixed(2)) },
    { period: String(year), kinch: Number(kinchAfter.toFixed(2)) },
  ];

  return (
    <ChartContainer
      config={chartConfig}
      className="aspect-auto h-[140px] w-full"
    >
      <BarChart
        data={data}
        layout="vertical"
        margin={{ left: 4, right: 16, top: 4, bottom: 4 }}
      >
        <CartesianGrid horizontal={false} />
        <XAxis
          type="number"
          domain={[0, "auto"]}
          tickLine={false}
          axisLine={false}
        />
        <YAxis
          type="category"
          dataKey="period"
          width={56}
          tickLine={false}
          axisLine={false}
        />
        <ChartTooltip
          cursor={false}
          content={
            <ChartTooltipContent
              formatter={(value) => (
                <div className="flex w-full items-center justify-between gap-4">
                  <span className="text-muted-foreground">Kinch overall</span>
                  <span className="font-mono font-medium tabular-nums">
                    {value}
                  </span>
                </div>
              )}
            />
          }
        />
        <Bar
          dataKey="kinch"
          fill="var(--color-kinch)"
          radius={4}
          barSize={28}
        />
      </BarChart>
    </ChartContainer>
  );
}
