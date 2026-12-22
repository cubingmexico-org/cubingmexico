import { type CompetitorStats } from "./statistics";

export const DNF_VALUE = 0x7fffffff;
const MAX_FLOOR_ATTEMPTS = 64;
const HIST_INCLUDE_THRESHOLD = 0.0001;

export type OddsEventFormat = "ao5" | "mo3" | "bo3" | "fmc";

export function getOddsEventFormat(eventId: string): OddsEventFormat {
  switch (eventId) {
    case "333fm":
      return "fmc";
    case "666":
    case "777":
    case "333bf":
    case "444bf":
    case "555bf":
      return eventId.endsWith("bf") ? "bo3" : "mo3";
    default:
      return "ao5";
  }
}

export function getNumSolvesForFormat(format: OddsEventFormat): number {
  return format === "ao5" ? 5 : 3;
}

export interface SimulationCompetitor {
  id: string;
  name: string;
  stateId?: string | null;
  /** Optional fitted distribution; null if competitor has no prior solves */
  stats: CompetitorStats | null;
  /**
   * Optional partial/entered round results (0 = not yet solved, <0 = DNF/DNS, >0 = centiseconds or FMC moves).
   * For FMC, pass raw move counts (e.g. 26) or centi-moves (e.g. 2600); values < 200 are scaled by 100.
   */
  enteredResults?: ReadonlyArray<number>;
}

export interface HistogramBin {
  /** Bucket value in centiseconds (or centi-moves for FMC) */
  value: number;
  /** Probability mass in [0, 1] */
  probability: number;
}

export interface CompetitorSimulationResult {
  id: string;
  name: string;
  stateId?: string | null;
  winProbability: number;
  podiumProbability: number;
  expectedRank: number;
  /** Probability of finishing at each 0-indexed rank (index 0 = 1st place) */
  rankProbabilities: number[];
  singleHistogram: HistogramBin[];
  averageHistogram: HistogramBin[];
  sampleSize: number;
  weightedMean: number | null;
  weightedStdev: number | null;
}

export interface RunSimulationsOptions {
  format: OddsEventFormat;
  includeDnf?: boolean;
  simulationCount?: number;
  recordHistograms?: boolean;
  /** Optional deterministic seed for reproducible results / tests */
  seed?: number;
}

/** Fast deterministic PRNG (mulberry32). */
function createRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function createStandardNormal(rand: () => number): () => number {
  let spare: number | null = null;
  return () => {
    if (spare !== null) {
      const val = spare;
      spare = null;
      return val;
    }
    let u = 0;
    let v = 0;
    while (u <= 1e-12) u = rand();
    while (v <= 1e-12) v = rand();
    const mag = Math.sqrt(-2 * Math.log(u));
    const theta = 2 * Math.PI * v;
    spare = mag * Math.sin(theta);
    return mag * Math.cos(theta);
  };
}

function sampleLogSkewNorm(
  stats: CompetitorStats,
  normal: () => number,
): number {
  for (let i = 0; i < MAX_FLOOR_ATTEMPTS; i++) {
    const u0 = normal();
    const v = normal();
    const u1 = stats.delta * u0 + stats.deltaFactor * v;
    const z = u0 >= 0 ? u1 : -u1;
    const value = Math.exp(stats.location + stats.shape * z);
    if (value >= stats.floor) {
      return value;
    }
  }
  return stats.floor;
}

function generateSolve(
  stats: CompetitorStats,
  rand: () => number,
  normal: () => number,
  includeDnf: boolean,
): number {
  if (!stats.isValid) return DNF_VALUE;
  if (includeDnf && stats.dnfRate > 0 && rand() < stats.dnfRate) {
    return DNF_VALUE;
  }
  return Math.max(1, Math.round(sampleLogSkewNorm(stats, normal)));
}

/**
 * Evaluate WCA round result: returns [primaryScore, tieBreakerBest].
 * Lower is better; DNF_VALUE is worst.
 */
export function calculateRoundScore(
  solves: ReadonlyArray<number>,
  format: OddsEventFormat,
): [number, number] {
  if (format === "ao5") {
    let min = DNF_VALUE;
    let max = -1;
    let sum = 0;
    let dnfCount = 0;
    for (let i = 0; i < 5; i++) {
      const s = solves[i] ?? DNF_VALUE;
      if (s >= DNF_VALUE) {
        dnfCount++;
        max = DNF_VALUE;
      } else {
        if (s < min) min = s;
        if (s > max) max = s;
        sum += s;
      }
    }
    if (dnfCount >= 2) return [DNF_VALUE, min];
    const trimmedSum = dnfCount === 1 ? sum - min : sum - min - max;
    return [Math.round(trimmedSum / 3), min];
  }

  if (format === "bo3") {
    let best = DNF_VALUE;
    for (let i = 0; i < 3; i++) {
      const s = solves[i] ?? DNF_VALUE;
      if (s < best) best = s;
    }
    return [best, best];
  }

  // mo3 or fmc (both are Mean of 3, tie-break by best single)
  let best = DNF_VALUE;
  let sum = 0;
  for (let i = 0; i < 3; i++) {
    const s = solves[i] ?? DNF_VALUE;
    if (s >= DNF_VALUE) return [DNF_VALUE, best];
    if (s < best) best = s;
    sum += s;
  }
  return [Math.round(sum / 3), best];
}

function truncateForHistogram(value: number, isFmc: boolean): number {
  if (isFmc) return Math.round(value / 100) * 100;
  return Math.floor(value / 10) * 10;
}

function finalizeHistogram(
  counts: Map<number, number>,
  totalDraws: number,
): HistogramBin[] {
  if (totalDraws <= 0 || counts.size === 0) return [];
  const bins: HistogramBin[] = [];
  for (const [value, count] of counts.entries()) {
    const probability = count / totalDraws;
    if (probability >= HIST_INCLUDE_THRESHOLD) {
      bins.push({ value, probability });
    }
  }
  bins.sort((a, b) => a.value - b.value);
  return bins;
}

export function runSimulations(
  competitors: ReadonlyArray<SimulationCompetitor>,
  options: RunSimulationsOptions,
): CompetitorSimulationResult[] {
  const numCompetitors = competitors.length;
  if (numCompetitors === 0) return [];

  const format = options.format;
  const numSolves = getNumSolvesForFormat(format);
  const isFmc = format === "fmc";
  const includeDnf = options.includeDnf ?? true;
  const simulationCount = Math.max(1, options.simulationCount ?? 5000);
  const recordHistograms = options.recordHistograms ?? true;
  const rand = createRng(options.seed ?? Date.now());
  const normal = createStandardNormal(rand);

  const manualResults = competitors.map((c) => {
    const arr = new Int32Array(numSolves);
    const entered = c.enteredResults ?? [];
    for (let i = 0; i < numSolves && i < entered.length; i++) {
      const v = entered[i] ?? 0;
      if (v < 0) {
        arr[i] = DNF_VALUE;
      } else if (v > 0) {
        arr[i] = isFmc && v < 200 ? v * 100 : v;
      }
    }
    return arr;
  });

  const rankCounts = Array.from(
    { length: numCompetitors },
    () => new Uint32Array(numCompetitors),
  );
  const singleHists = recordHistograms
    ? Array.from({ length: numCompetitors }, () => new Map<number, number>())
    : null;
  const avgHists = recordHistograms
    ? Array.from({ length: numCompetitors }, () => new Map<number, number>())
    : null;

  const solvesBuf = new Array<number>(numSolves);
  const entries = Array.from({ length: numCompetitors }, (_, idx) => ({
    idx,
    avg: DNF_VALUE,
    best: DNF_VALUE,
  }));

  for (let sim = 0; sim < simulationCount; sim++) {
    for (let c = 0; c < numCompetitors; c++) {
      const comp = competitors[c]!;
      const manual = manualResults[c]!;

      for (let s = 0; s < numSolves; s++) {
        const m = manual[s]!;
        if (m !== 0) {
          solvesBuf[s] = m;
          continue;
        }
        if (!comp.stats) {
          solvesBuf[s] = DNF_VALUE;
          continue;
        }
        const raw = generateSolve(comp.stats, rand, normal, includeDnf);
        const solve = raw >= DNF_VALUE ? DNF_VALUE : isFmc ? raw * 100 : raw;
        solvesBuf[s] = solve;

        if (singleHists && solve < DNF_VALUE) {
          const bucket = truncateForHistogram(solve, isFmc);
          const map = singleHists[c]!;
          map.set(bucket, (map.get(bucket) ?? 0) + 1);
        }
      }

      const [avg, best] = calculateRoundScore(solvesBuf, format);
      if (avgHists && avg < DNF_VALUE) {
        const bucket = truncateForHistogram(avg, isFmc);
        const map = avgHists[c]!;
        map.set(bucket, (map.get(bucket) ?? 0) + 1);
      }

      const entry = entries[c]!;
      entry.idx = c;
      entry.avg = avg;
      entry.best = best;
    }

    entries.sort((a, b) => (a.avg !== b.avg ? a.avg - b.avg : a.best - b.best));

    let currentRank = 0;
    let prevAvg = entries[0]!.avg;
    let prevBest = entries[0]!.best;
    for (let i = 0; i < numCompetitors; i++) {
      const entry = entries[i]!;
      if (entry.avg !== prevAvg || entry.best !== prevBest) {
        currentRank = i;
        prevAvg = entry.avg;
        prevBest = entry.best;
      }
      rankCounts[entry.idx]![currentRank]!++;
    }
  }

  return competitors.map((comp, idx) => {
    const counts = rankCounts[idx]!;
    const rankProbabilities = new Array<number>(numCompetitors);
    let expectedRank = 0;
    let podiumProbability = 0;

    for (let r = 0; r < numCompetitors; r++) {
      const p = counts[r]! / simulationCount;
      rankProbabilities[r] = p;
      expectedRank += (r + 1) * p;
      if (r < 3) podiumProbability += p;
    }

    return {
      id: comp.id,
      name: comp.name,
      stateId: comp.stateId,
      winProbability: rankProbabilities[0] ?? 0,
      podiumProbability,
      expectedRank,
      rankProbabilities,
      singleHistogram: singleHists
        ? finalizeHistogram(singleHists[idx]!, simulationCount * numSolves)
        : [],
      averageHistogram: avgHists
        ? finalizeHistogram(avgHists[idx]!, simulationCount)
        : [],
      sampleSize: comp.stats?.sampleSize ?? 0,
      weightedMean: comp.stats?.weightedMean ?? null,
      weightedStdev: comp.stats?.weightedStdev ?? null,
    };
  });
}

/**
 * Build a solve distribution histogram directly from observed solves (no simulation).
 */
export function buildObservedHistogram(
  solves: ReadonlyArray<number>,
  isFmc = false,
): HistogramBin[] {
  const counts = new Map<number, number>();
  let total = 0;
  for (const s of solves) {
    if (s <= 0) continue;
    const scaled = isFmc && s < 200 ? s * 100 : s;
    const bucket = truncateForHistogram(scaled, isFmc);
    counts.set(bucket, (counts.get(bucket) ?? 0) + 1);
    total++;
  }
  return finalizeHistogram(counts, total);
}
