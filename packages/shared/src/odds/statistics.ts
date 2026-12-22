/**
 * Statistical modeling for WCA solve times.
 *
 * Fits a recency-weighted (exponential half-life) log-skew-normal distribution
 * via method of moments, computes DNF rate, and sets a rejection-sampling floor
 * at 0.7x the fastest observed solve so wide/bimodal distributions (e.g. BLD)
 * cannot sample physically impossible sub-second solves.
 */

const MAX_SKEW_LIMIT = 0.99527;

export interface WeightedStats {
  mean: number;
  variance: number;
  stdev: number;
}

export interface SkewNormParams {
  /** Skewness parameter (alpha) */
  alpha: number;
  /** Scale/shape parameter (omega) */
  omega: number;
  /** Location parameter (xi) */
  xi: number;
}

export interface DatedSolveBatch {
  /** Days elapsed between the competition/round date and the reference date */
  daysSince: number;
  /** Raw WCA attempts in centiseconds (or moves for FMC); <= 0 means DNF/DNS/empty */
  solves: number[];
}

export interface CompetitorStats {
  /** Log-space location parameter (xi) */
  location: number;
  /** Log-space scale parameter (omega) */
  shape: number;
  /** Derived skew factor delta = alpha / sqrt(1 + alpha^2) */
  delta: number;
  /** Derived sqrt(1 - delta^2) for fast sampling */
  deltaFactor: number;
  /** Weighted DNF rate in [0, 1] */
  dnfRate: number;
  /** Weighted mean on raw scale (for display / sorting) */
  weightedMean: number;
  /** Weighted standard deviation on raw scale (for consistency display) */
  weightedStdev: number;
  /** Number of non-DNF solves in the window */
  sampleSize: number;
  /** Rejection-sampling floor (0.7 * fastest observed solve) */
  floor: number;
  /** True when at least one valid solve exists */
  isValid: boolean;
}

export function calcWeightedStats(
  data: ReadonlyArray<readonly [number, number]>,
): WeightedStats {
  if (data.length === 0) {
    return { mean: 0, variance: 0, stdev: 0 };
  }

  let totalWeight = 0;
  let weightedSum = 0;
  let sumWeightSq = 0;

  for (const [val, w] of data) {
    totalWeight += w;
    weightedSum += val * w;
    sumWeightSq += w * w;
  }

  if (totalWeight <= 0) {
    return { mean: 0, variance: 0, stdev: 0 };
  }

  const mean = weightedSum / totalWeight;

  let weightedSqDiff = 0;
  for (const [val, w] of data) {
    const diff = val - mean;
    weightedSqDiff += w * diff * diff;
  }

  let variance = 0;
  if (data.length > 1) {
    const effectiveN = (totalWeight * totalWeight) / sumWeightSq;
    if (effectiveN > 1.001) {
      variance =
        weightedSqDiff / (totalWeight * ((effectiveN - 1) / effectiveN));
    }
  }

  return {
    mean,
    variance,
    stdev: Math.sqrt(Math.max(0, variance)),
  };
}

export function fitWeightedSkewNorm(
  data: ReadonlyArray<readonly [number, number]>,
): SkewNormParams {
  const stats = calcWeightedStats(data);
  if (stats.stdev === 0) {
    return { alpha: 0, omega: 0, xi: stats.mean };
  }

  let totalWeight = 0;
  let sumCubed = 0;
  for (const [val, w] of data) {
    const z = (val - stats.mean) / stats.stdev;
    totalWeight += w;
    sumCubed += w * z * z * z;
  }

  const weightedSkewness = totalWeight > 0 ? sumCubed / totalWeight : 0;
  const boundedSkew = Math.max(
    -MAX_SKEW_LIMIT,
    Math.min(MAX_SKEW_LIMIT, weightedSkewness),
  );
  const absSkew = Math.pow(Math.abs(boundedSkew), 2 / 3);
  const deltaTerm =
    ((Math.PI / 2) * absSkew) / (absSkew + Math.pow((4 - Math.PI) / 2, 2 / 3));

  const rawDelta = Math.sign(boundedSkew) * Math.sqrt(Math.max(0, deltaTerm));
  const delta = Math.max(-MAX_SKEW_LIMIT, Math.min(MAX_SKEW_LIMIT, rawDelta));
  const alpha = delta / Math.sqrt(Math.max(1e-12, 1 - delta * delta));
  const omega = Math.sqrt(
    Math.max(
      0,
      stats.variance / Math.max(1e-12, 1 - (2 * delta * delta) / Math.PI),
    ),
  );
  const xi = stats.mean - omega * delta * Math.sqrt(2 / Math.PI);

  return { alpha, omega, xi };
}

export function fitWeightedLogSkewNorm(
  data: ReadonlyArray<readonly [number, number]>,
): SkewNormParams {
  const logData: Array<[number, number]> = [];
  for (const [val, w] of data) {
    if (val > 0 && w > 0) {
      logData.push([Math.log(val), w]);
    }
  }
  return fitWeightedSkewNorm(logData);
}

/**
 * Fit CompetitorStats from dated solve batches using an exponential half-life (in days).
 */
export function fitCompetitorStats(
  batches: ReadonlyArray<DatedSolveBatch>,
  halfLifeDays = 180,
): CompetitorStats | null {
  const safeHalfLife = Math.max(1, halfLifeDays);
  const validWeighted: Array<[number, number]> = [];
  let totalAttemptWeight = 0;
  let dnfWeight = 0;
  let fastest = Number.POSITIVE_INFINITY;

  for (const batch of batches) {
    const days = Math.max(0, batch.daysSince);
    const weight = Math.pow(0.5, days / safeHalfLife);

    for (const solve of batch.solves) {
      if (solve === 0) continue; // padding / unattempted
      totalAttemptWeight += weight;
      if (solve < 0) {
        // -1 = DNF, -2 = DNS
        dnfWeight += weight;
      } else {
        validWeighted.push([solve, weight]);
        if (solve < fastest) {
          fastest = solve;
        }
      }
    }
  }

  if (validWeighted.length === 0) {
    return null;
  }

  const rawStats = calcWeightedStats(validWeighted);
  const params = fitWeightedLogSkewNorm(validWeighted);
  const delta = params.alpha / Math.sqrt(1 + params.alpha * params.alpha);
  const deltaFactor = Math.sqrt(Math.max(0, 1 - delta * delta));
  const dnfRate = totalAttemptWeight > 0 ? dnfWeight / totalAttemptWeight : 0;

  return {
    location: params.xi,
    shape: params.omega,
    delta,
    deltaFactor,
    dnfRate,
    weightedMean: rawStats.mean,
    weightedStdev: rawStats.stdev,
    sampleSize: validWeighted.length,
    floor: 0.7 * fastest,
    isValid: true,
  };
}
