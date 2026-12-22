import type { CompetitorSimulationResult } from "@workspace/shared/odds";

export interface OddsExportRow {
  rank: number;
  wcaId: string;
  name: string;
  winProbability: number;
  podiumProbability: number;
  expectedRank: number;
  /** Seconds for timed events, moves for FMC; null when there is no history */
  weightedMean: number | null;
  sampleSize: number;
}

export interface OddsExportMeta {
  eventId: string;
  startDate?: string;
  endDate?: string;
  halfLifeDays: number;
  includeDnf: boolean;
}

/** Converts simulator results to export rows, already in display order. */
export function toOddsExportRows(
  results: ReadonlyArray<CompetitorSimulationResult>,
  isFmc: boolean,
): OddsExportRow[] {
  return results.map((r, index) => ({
    rank: index + 1,
    wcaId: r.id,
    name: r.name,
    winProbability: r.winProbability,
    podiumProbability: r.podiumProbability,
    expectedRank: r.expectedRank,
    weightedMean:
      r.weightedMean == null
        ? null
        : isFmc
          ? r.weightedMean
          : r.weightedMean / 100,
    sampleSize: r.sampleSize,
  }));
}

const CSV_HEADERS = [
  "rank",
  "wca_id",
  "name",
  "win_probability",
  "podium_probability",
  "expected_rank",
  "weighted_mean",
  "sample_size",
] as const;

function escapeCsv(value: string | number | null): string {
  if (value === null) return "";
  const text = String(value);
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

/** Builds a CSV document (RFC 4180 quoting). Probabilities are written as 0-1 fractions. */
export function toOddsCsv(rows: ReadonlyArray<OddsExportRow>): string {
  const lines = rows.map((row) =>
    [
      row.rank,
      row.wcaId,
      row.name,
      row.winProbability,
      row.podiumProbability,
      row.expectedRank,
      row.weightedMean,
      row.sampleSize,
    ]
      .map((cell) => escapeCsv(cell))
      .join(","),
  );
  return [CSV_HEADERS.join(","), ...lines].join("\n");
}

/** Builds a JSON document with the simulation settings and results. */
export function toOddsJson(
  rows: ReadonlyArray<OddsExportRow>,
  meta: OddsExportMeta,
): string {
  return JSON.stringify(
    {
      ...meta,
      generatedAt: new Date().toISOString(),
      results: rows,
    },
    null,
    2,
  );
}

/** Triggers a browser download of a text file. Client-only. */
export function downloadTextFile(
  filename: string,
  content: string,
  mimeType: string,
): void {
  const blob = new Blob([content], { type: `${mimeType};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}
