"use client";

import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";
import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@workspace/ui/components/chart";
import { eventNames } from "@/lib/constants";

const ROW_HEIGHT = 34;
const MAX_EVENTS = 10;

const chartConfig = {
  gold: {
    label: "Oro",
    color: "#f59e0b",
  },
  silver: {
    label: "Plata",
    color: "#94a3b8",
  },
  bronze: {
    label: "Bronce",
    color: "#b45309",
  },
} satisfies ChartConfig;

export type PodiumEventChartRow = {
  eventId: string;
  eventName: string;
  gold: number;
  silver: number;
  bronze: number;
};

function eventLabel(eventId: string, fallback: string): string {
  return eventNames[eventId] ?? fallback;
}

export function SummaryPodiumsByEventChart({
  events,
}: {
  events: PodiumEventChartRow[];
}) {
  const data = events
    .map((row) => ({
      eventId: row.eventId,
      label: eventLabel(row.eventId, row.eventName),
      gold: row.gold,
      silver: row.silver,
      bronze: row.bronze,
      total: row.gold + row.silver + row.bronze,
    }))
    .filter((row) => row.total > 0)
    .sort((a, b) => b.total - a.total || a.label.localeCompare(b.label))
    .slice(0, MAX_EVENTS);

  if (data.length === 0) return null;

  return (
    <ChartContainer
      config={chartConfig}
      className="aspect-auto w-full"
      style={{ height: data.length * ROW_HEIGHT + 56 }}
    >
      <BarChart
        data={data}
        layout="vertical"
        margin={{ left: 4, right: 16, top: 4, bottom: 4 }}
      >
        <CartesianGrid horizontal={false} />
        <XAxis
          type="number"
          allowDecimals={false}
          tickLine={false}
          axisLine={false}
        />
        <YAxis
          type="category"
          dataKey="label"
          width={128}
          tickLine={false}
          axisLine={false}
          interval={0}
        />
        <ChartTooltip
          cursor={false}
          content={
            <ChartTooltipContent
              formatter={(value, name) => (
                <div className="flex w-full items-center justify-between gap-4">
                  <span className="text-muted-foreground">
                    {chartConfig[name as keyof typeof chartConfig]?.label ??
                      name}
                  </span>
                  <span className="font-mono font-medium tabular-nums">
                    {value}
                  </span>
                </div>
              )}
            />
          }
        />
        <ChartLegend content={<ChartLegendContent />} />
        <Bar dataKey="gold" stackId="medals" fill="var(--color-gold)" />
        <Bar dataKey="silver" stackId="medals" fill="var(--color-silver)" />
        <Bar
          dataKey="bronze"
          stackId="medals"
          fill="var(--color-bronze)"
          radius={[0, 3, 3, 0]}
        />
      </BarChart>
    </ChartContainer>
  );
}
