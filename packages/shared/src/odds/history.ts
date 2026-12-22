import { fitCompetitorStats, type DatedSolveBatch } from "./statistics";
import { runSimulations, type OddsEventFormat } from "./simulation";

export interface HistoricalCompetitorSolves {
  id: string;
  name: string;
  stateId?: string | null;
  /** Solves tagged with ISO date string (YYYY-MM-DD) */
  batches: ReadonlyArray<{ date: string; solves: ReadonlyArray<number> }>;
}

export interface OddsHistoryCompetitorPoint {
  id: string;
  name: string;
  winProbability: number;
  podiumProbability: number;
  expectedRank: number;
  sampleSize: number;
}

export interface OddsHistoryPoint {
  /** ISO YYYY-MM-DD date at the end of this monthly window */
  date: string;
  competitors: OddsHistoryCompetitorPoint[];
}

export interface OddsHistoryOptions {
  format: OddsEventFormat;
  /** Number of monthly steps (default 12) */
  steps?: number;
  /** Lookback window length in days for each step (default 365) */
  windowDays?: number;
  halfLifeDays?: number;
  includeDnf?: boolean;
  simulationCount?: number;
  referenceDate?: Date;
  seed?: number;
}

const MS_PER_DAY = 86_400_000;

function subtractMonths(date: Date, months: number): Date {
  const d = new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()),
  );
  d.setUTCMonth(d.getUTCMonth() - months);
  return d;
}

function toIsoDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/**
 * Slides the lookback window back `steps` monthly intervals and simulates
 * win/podium probabilities at each step.
 */
export function runOddsHistory(
  competitors: ReadonlyArray<HistoricalCompetitorSolves>,
  options: OddsHistoryOptions,
): OddsHistoryPoint[] {
  if (competitors.length === 0) return [];

  const steps = Math.max(1, options.steps ?? 12);
  const windowDays = Math.max(30, options.windowDays ?? 365);
  const halfLifeDays = options.halfLifeDays ?? 180;
  const referenceDate = options.referenceDate ?? new Date();
  const points: OddsHistoryPoint[] = [];

  for (let step = steps - 1; step >= 0; step--) {
    const endDate = subtractMonths(referenceDate, step);
    const endMs = endDate.getTime();
    const startMs = endMs - windowDays * MS_PER_DAY;

    const simCompetitors = competitors.map((comp) => {
      const datedBatches: DatedSolveBatch[] = [];
      for (const batch of comp.batches) {
        const batchMs = Date.parse(batch.date);
        if (Number.isNaN(batchMs) || batchMs < startMs || batchMs > endMs)
          continue;
        datedBatches.push({
          daysSince: Math.max(0, (endMs - batchMs) / MS_PER_DAY),
          solves: [...batch.solves],
        });
      }
      return {
        id: comp.id,
        name: comp.name,
        stateId: comp.stateId,
        stats: fitCompetitorStats(datedBatches, halfLifeDays),
      };
    });

    const results = runSimulations(simCompetitors, {
      format: options.format,
      includeDnf: options.includeDnf ?? true,
      simulationCount: options.simulationCount ?? 2500,
      recordHistograms: false,
      seed: options.seed !== undefined ? options.seed + step : undefined,
    });

    points.push({
      date: toIsoDate(endDate),
      competitors: results.map((r) => ({
        id: r.id,
        name: r.name,
        winProbability: r.winProbability,
        podiumProbability: r.podiumProbability,
        expectedRank: r.expectedRank,
        sampleSize: r.sampleSize,
      })),
    });
  }

  return points;
}
