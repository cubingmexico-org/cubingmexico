import type { HistogramBin } from "@workspace/shared/odds";

/** Shared palette for multi-series odds charts. */
export const ODDS_SERIES_COLORS = [
  "#10b981",
  "#3b82f6",
  "#f59e0b",
  "#ec4899",
  "#8b5cf6",
  "#06b6d4",
  "#84cc16",
  "#f43f5e",
];

export interface OverlaySeriesInput {
  id: string;
  name: string;
  bins: ReadonlyArray<HistogramBin>;
}

export type OverlayRow = { value: number } & Record<string, number>;

/**
 * Aligns several histograms on a shared x-axis (solve value). Each series
 * gets a percentage per value; bins missing for a series count as 0%.
 */
export function buildOverlayData(
  series: ReadonlyArray<OverlaySeriesInput>,
): OverlayRow[] {
  const values = new Set<number>();
  for (const s of series) {
    for (const bin of s.bins) values.add(bin.value);
  }

  const probabilityByValue = series.map(
    (s) => new Map(s.bins.map((bin) => [bin.value, bin.probability])),
  );

  return Array.from(values)
    .sort((a, b) => a - b)
    .map((value) => {
      const row: OverlayRow = { value };
      series.forEach((s, index) => {
        const probability = probabilityByValue[index]!.get(value) ?? 0;
        row[s.id] = Number((probability * 100).toFixed(2));
      });
      return row;
    });
}

export interface WinShareSlice {
  name: string;
  value: number;
}

/**
 * Win probability per competitor, top `maxSlices` by win chance, with the
 * remainder grouped as "Resto". Values are percentages.
 */
export function buildWinShareData(
  results: ReadonlyArray<{ name: string; winProbability: number }>,
  maxSlices = 8,
): WinShareSlice[] {
  const sorted = [...results].sort(
    (a, b) => b.winProbability - a.winProbability,
  );
  const top = sorted.slice(0, maxSlices).map((r) => ({
    name: r.name,
    value: Number((r.winProbability * 100).toFixed(2)),
  }));
  const rest = sorted
    .slice(maxSlices)
    .reduce((sum, r) => sum + r.winProbability, 0);
  if (rest > 0) {
    top.push({ name: "Resto", value: Number((rest * 100).toFixed(2)) });
  }
  return top.filter((slice) => slice.value > 0);
}
