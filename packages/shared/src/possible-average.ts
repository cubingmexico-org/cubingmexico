/** Sentinel for DNF in attempt lists (sorts after every finite time). */
export const DNF = Number.POSITIVE_INFINITY;

export type FormatKind = "ao5" | "mo3";

export type AttemptValue = number | typeof DNF;

export type PossibleAverageResult =
  | { status: "incomplete" }
  | { status: "invalid" }
  | {
      status: "possible";
      bpa: number | typeof DNF;
      wpa: number | typeof DNF;
    }
  | {
      status: "complete";
      average: number | typeof DNF;
    };

export type TargetNeedResult =
  | { status: "idle" }
  | { status: "invalid" }
  | { status: "incomplete" }
  | { status: "impossible" }
  | { status: "guaranteed" }
  | { status: "need"; maxCentiseconds: number };

function isDnf(value: AttemptValue): boolean {
  return value === DNF;
}

function compareAttempts(a: AttemptValue, b: AttemptValue): number {
  if (a === b) return 0;
  if (isDnf(a)) return 1;
  if (isDnf(b)) return -1;
  return a - b;
}

function meanOf(values: number[]): number {
  return values.reduce((sum, v) => sum + v, 0) / values.length;
}

/** Trimmed Ao5 / plain Mo3 over a full set of attempts. */
export function computeAverage(
  attempts: AttemptValue[],
  format: FormatKind,
): number | typeof DNF | null {
  const expected = format === "ao5" ? 5 : 3;
  if (attempts.length !== expected) return null;

  if (format === "mo3") {
    if (attempts.some(isDnf)) return DNF;
    return meanOf(attempts as number[]);
  }

  const sorted = [...attempts].sort(compareAttempts);
  const dnfCount = sorted.filter(isDnf).length;
  if (dnfCount > 1) return DNF;

  const middle = sorted.slice(1, 4);
  if (middle.some(isDnf)) return DNF;
  return meanOf(middle as number[]);
}

/**
 * BPA / WPA from the first N−1 attempts of an Ao5 (4) or Mo3 (2).
 * Empty slots → incomplete; invalid digit parse is handled by the caller.
 */
export function computePossibleAverages(
  completed: AttemptValue[],
  format: FormatKind,
): PossibleAverageResult {
  const needed = format === "ao5" ? 4 : 2;
  if (completed.length < needed) return { status: "incomplete" };
  if (completed.length > needed) {
    // Caller should pass exactly the prefix; treat overflow as complete path elsewhere.
    return { status: "incomplete" };
  }

  if (format === "mo3") {
    const [a, b] = completed;
    if (a === undefined || b === undefined) return { status: "incomplete" };
    if (isDnf(a) || isDnf(b)) {
      return { status: "possible", bpa: DNF, wpa: DNF };
    }
    // Best last → 0; worst last → DNF.
    return { status: "possible", bpa: (a + b) / 3, wpa: DNF };
  }

  const sorted = [...completed].sort(compareAttempts);
  const [a, b, c, d] = sorted;
  if (
    a === undefined ||
    b === undefined ||
    c === undefined ||
    d === undefined
  ) {
    return { status: "incomplete" };
  }

  const dnfCount = sorted.filter(isDnf).length;

  let bpa: number | typeof DNF;
  if (dnfCount >= 2) {
    bpa = DNF;
  } else if (dnfCount === 1) {
    // Drop perfect 5th (best) + DNF (worst) → mean of three finite times.
    bpa = meanOf([a, b, c] as number[]);
  } else {
    bpa = meanOf([a, b, c] as number[]);
  }

  let wpa: number | typeof DNF;
  if (dnfCount >= 1) {
    // Another DNF (or keeping the existing one in the middle) DNFs the average.
    wpa = DNF;
  } else {
    wpa = meanOf([b, c, d] as number[]);
  }

  return { status: "possible", bpa, wpa };
}

/**
 * What the last solve must be (at most) to finish ≤ target average.
 */
export function computeTargetNeed(
  completed: AttemptValue[],
  format: FormatKind,
  target: number | null | "invalid",
): TargetNeedResult {
  if (target === null) return { status: "idle" };
  if (target === "invalid") return { status: "invalid" };

  const possible = computePossibleAverages(completed, format);
  if (possible.status === "incomplete") return { status: "incomplete" };
  if (possible.status !== "possible") return { status: "incomplete" };

  const { bpa, wpa } = possible;

  if (!isDnf(bpa) && bpa > target) return { status: "impossible" };
  if (isDnf(bpa)) return { status: "impossible" };

  // Guaranteed even in the worst case (numeric WPA ≤ target).
  if (!isDnf(wpa) && wpa <= target) return { status: "guaranteed" };

  if (format === "mo3") {
    const [a, b] = completed;
    if (a === undefined || b === undefined || isDnf(a) || isDnf(b)) {
      return { status: "impossible" };
    }
    return { status: "need", maxCentiseconds: 3 * target - a - b };
  }

  const sorted = [...completed].sort(compareAttempts);
  const finite = sorted.filter((v): v is number => !isDnf(v));
  // With 0 or 1 DNF among 4, there are 3 or 4 finite times; middle pair for the formula is indices 1 and 2 of the sorted-4 (b, c).
  const b = sorted[1];
  const c = sorted[2];
  if (b === undefined || c === undefined || isDnf(b) || isDnf(c)) {
    return { status: "impossible" };
  }

  // Guard: need at least three countable solves for an Ao5 target.
  if (finite.length < 3) return { status: "impossible" };

  return { status: "need", maxCentiseconds: 3 * target - b - c };
}

/** Live / WCA attempt value → AttemptValue (skip empty/DNS). */
export function liveAttemptToPossibleValue(value: number): AttemptValue | null {
  if (value === 0 || value === -2) return null;
  if (value < 0) return DNF;
  return value;
}

/**
 * BPA/WPA for a live result's entered attempts. Blank when incomplete or already
 * complete (forecast is only for the last missing solve).
 */
export function forecastFromLiveAttempts(
  attempts: readonly { attempt_number: number; value: number }[],
  format: FormatKind,
): { bpa: number | null; wpa: number | null } {
  const completed: AttemptValue[] = [];
  for (const attempt of [...attempts].sort(
    (a, b) => a.attempt_number - b.attempt_number,
  )) {
    const mapped = liveAttemptToPossibleValue(attempt.value);
    if (mapped != null) completed.push(mapped);
  }

  const expected = format === "ao5" ? 5 : 3;
  const needed = expected - 1;
  if (completed.length !== needed) {
    return { bpa: null, wpa: null };
  }

  const possible = computePossibleAverages(completed, format);
  if (possible.status !== "possible") {
    return { bpa: null, wpa: null };
  }

  // Live display uses -1 for DNF.
  const toLive = (value: number | typeof DNF) =>
    value === DNF ? -1 : Math.round(value);

  return { bpa: toLive(possible.bpa), wpa: toLive(possible.wpa) };
}

export function formatKindFromRoundFormat(
  format: string | null | undefined,
): FormatKind | null {
  if (format === "a") return "ao5";
  if (format === "m") return "mo3";
  return null;
}
