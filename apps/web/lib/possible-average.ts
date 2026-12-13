import { digitsToCentiseconds, formatDigitTime } from "@/lib/digit-time";
import {
  computeAverage,
  computePossibleAverages,
  computeTargetNeed,
  DNF,
  type AttemptValue,
  type FormatKind,
  type PossibleAverageResult,
  type TargetNeedResult,
} from "@workspace/shared/possible-average";

export {
  computeAverage,
  computePossibleAverages,
  computeTargetNeed,
  DNF,
  type AttemptValue,
  type FormatKind,
  type PossibleAverageResult,
  type TargetNeedResult,
} from "@workspace/shared/possible-average";

export type ParsedAttempt = AttemptValue | null | "invalid";

/** Digits string + optional DNF flag → attempt value. */
export function parseAttemptDigits(
  digits: string,
  isDnfFlag: boolean,
): ParsedAttempt {
  if (isDnfFlag) return DNF;
  const value = digitsToCentiseconds(digits);
  if (value === null) return null;
  if (value === "invalid") return "invalid";
  return value;
}

/**
 * Split UI slots into "completed so far" for WPA/BPA vs full average.
 * Uses filled attempts in order (skips empty).
 */
export function analyzeAttempts(
  slots: { digits: string; dnf: boolean }[],
  format: FormatKind,
): {
  parseStatus: "ok" | "invalid";
  filled: AttemptValue[];
  possible: PossibleAverageResult;
  completeAverage: number | typeof DNF | null;
} {
  const expected = format === "ao5" ? 5 : 3;
  const prefixNeeded = expected - 1;

  const filled: AttemptValue[] = [];
  for (const slot of slots.slice(0, expected)) {
    const parsed = parseAttemptDigits(slot.digits, slot.dnf);
    if (parsed === "invalid") {
      return {
        parseStatus: "invalid",
        filled: [],
        possible: { status: "invalid" },
        completeAverage: null,
      };
    }
    if (parsed !== null) filled.push(parsed);
  }

  if (filled.length === expected) {
    return {
      parseStatus: "ok",
      filled,
      possible: {
        status: "complete",
        average: computeAverage(filled, format) ?? DNF,
      },
      completeAverage: computeAverage(filled, format),
    };
  }

  if (filled.length === prefixNeeded) {
    return {
      parseStatus: "ok",
      filled,
      possible: computePossibleAverages(filled, format),
      completeAverage: null,
    };
  }

  return {
    parseStatus: "ok",
    filled,
    possible: { status: "incomplete" },
    completeAverage: null,
  };
}

function isDnf(value: AttemptValue): boolean {
  return value === DNF;
}

/** Format BPA/WPA/average for display. */
export function formatAverageValue(value: number | typeof DNF | null): string {
  if (value === null) return "--.--";
  if (isDnf(value)) return "DNF";
  // Round to nearest centisecond for display consistency with WCA averages.
  return formatDigitTime(Math.round(value));
}

export function formatTargetNeed(result: TargetNeedResult): string {
  switch (result.status) {
    case "idle":
    case "incomplete":
      return "--.--";
    case "invalid":
      return "--.--";
    case "impossible":
      return "Imposible";
    case "guaranteed":
      return "Garantizado";
    case "need":
      if (result.maxCentiseconds < 0) {
        // Any finish better than this impossible bound still works only if ≤ 0 —
        // treat as needing a sub-0 which means any non-DNF if BPA ≤ target was already checked.
        // Negative means sum of counting solves already beats 3T; still need a successful solve ≤ that (impossible time),
        // but practically any non-DNF that keeps WPA path... Actually if max < 0, you need time ≤ negative → only possible if we already said impossible via BPA.
        // If BPA ≤ T and need < 0: any solve that doesn't push middle above T — mathematically need ≤ negative means even 0 may not be enough when...
        // 3T - b - c < 0 means b+c > 3T, so mean of b,c,x ≥ (b+c)/3 > T for any x≥0. That contradicts BPA ≤ T
        // because BPA = (a+b+c)/3 ≤ T ⇒ a+b+c ≤ 3T ⇒ b+c ≤ 3T - a ≤ 3T ⇒ 3T-b-c ≥ a ≥ 0.
        // So need is always ≥ 0 when BPA ≤ T. Clamp for safety.
        return formatDigitTime(0);
      }
      return `≤ ${formatDigitTime(Math.round(result.maxCentiseconds))}`;
  }
}
