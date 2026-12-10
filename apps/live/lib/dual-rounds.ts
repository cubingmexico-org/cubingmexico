import type { EnrichedLiveCompetitor, EnrichedLiveResult } from "./types";

type WcifRoundLike = {
  id?: string;
  linkedRounds?: string[] | null;
  advancementCondition?: unknown;
};

/** WCA Dual (linked) Rounds started in 2026; earlier competitions never have them. */
const DUAL_ROUNDS_START_YEAR = 2026;

type WcifEventLike = {
  rounds?: WcifRoundLike[];
};

/**
 * Map each round id → sibling linked round ids (excluding itself).
 */
export function extractLinkedRoundIdsByRound(
  wcif: unknown,
): Map<string, string[]> {
  const map = new Map<string, string[]>();
  const events = (wcif as { events?: WcifEventLike[] } | null)?.events;
  if (!Array.isArray(events)) return map;

  const competitionId = (wcif as { id?: string } | null)?.id;
  const year = /(\d{4})$/.exec(competitionId ?? "")?.[1];
  const dualEligible = year == null || Number(year) >= DUAL_ROUNDS_START_YEAR;

  for (const event of events) {
    const rounds = event.rounds ?? [];

    // The public WCIF often drops `linkedRounds` after the competition. A first
    // round without an advancement condition followed by another round can only
    // be a Dual Round (Reg 9v1), same fallback as the backend importer.
    const hasExplicitLinks = rounds.some(
      (round) => (round.linkedRounds ?? []).length > 0,
    );
    const first = rounds[0];
    const second = rounds[1];
    if (
      dualEligible &&
      !hasExplicitLinks &&
      first?.id &&
      second?.id &&
      first.advancementCondition == null
    ) {
      map.set(first.id, [second.id]);
      map.set(second.id, [first.id]);
      continue;
    }

    for (const round of rounds) {
      if (!round.id) continue;
      const linked = (round.linkedRounds ?? []).filter(
        (id): id is string => Boolean(id) && id !== round.id,
      );
      if (linked.length > 0) {
        map.set(round.id, linked);
      }
    }
  }

  return map;
}

export function siblingLinkedRoundId(
  roundId: string,
  linkedByRound: Map<string, string[]> | ReadonlyMap<string, string[]>,
): string | null {
  const siblings = linkedByRound.get(roundId);
  return siblings?.[0] ?? null;
}

function resultHasAttempts(result: EnrichedLiveResult): boolean {
  return result.attempts.some((a) => a.value !== 0) || result.best > 0;
}

/** Rounds in these formats (avg of 5, mean of 3) are ranked by average, the rest by best. */
export function roundSortsByAverage(format: string | null | undefined) {
  return format === "a" || format === "m";
}

function rankingKey(result: EnrichedLiveResult, byAverage: boolean): number[] {
  const valid = (value: number) =>
    value > 0 ? value : Number.MAX_SAFE_INTEGER;
  return byAverage
    ? [valid(result.average), valid(result.best)]
    : [valid(result.best)];
}

/**
 * Prefer the better of the two rows when `byAverage` is given (a dual round counts
 * each competitor's best result across both rounds); otherwise prefer the active
 * round's row when both exist, falling back to the row with attempts.
 */
export function preferDualResult(
  active: EnrichedLiveResult | undefined,
  sibling: EnrichedLiveResult | undefined,
  byAverage?: boolean,
): EnrichedLiveResult | null {
  if (active && sibling && byAverage !== undefined) {
    const a = rankingKey(active, byAverage);
    const b = rankingKey(sibling, byAverage);
    for (let i = 0; i < a.length; i++) {
      if (a[i]! !== b[i]!) return a[i]! < b[i]! ? active : sibling;
    }
    // Nothing to tell them apart (e.g. DNF in both): keep the one with attempts.
  }
  if (active && sibling) {
    if (resultHasAttempts(active)) return active;
    if (resultHasAttempts(sibling)) return sibling;
    return active;
  }
  return active ?? sibling ?? null;
}

export function combinedPlace(result: EnrichedLiveResult): number | null {
  return result.global_pos ?? result.local_pos ?? null;
}

export function mergeDualRoundResults(args: {
  activeRoundId: string;
  activeResults: readonly EnrichedLiveResult[];
  activeCompetitors: readonly EnrichedLiveCompetitor[];
  siblingResults: readonly EnrichedLiveResult[];
  siblingCompetitors: readonly EnrichedLiveCompetitor[];
  /** Round format; when given, each competitor keeps their better round. */
  format?: string | null;
}): {
  results: EnrichedLiveResult[];
  competitors: EnrichedLiveCompetitor[];
} {
  const activeByReg = new Map(
    args.activeResults.map((r) => [r.registration_id, r]),
  );
  const siblingByReg = new Map(
    args.siblingResults.map((r) => [r.registration_id, r]),
  );

  const registrationIds = new Set<number>([
    ...activeByReg.keys(),
    ...siblingByReg.keys(),
  ]);

  const results: EnrichedLiveResult[] = [];
  for (const registrationId of registrationIds) {
    const preferred = preferDualResult(
      activeByReg.get(registrationId),
      siblingByReg.get(registrationId),
      args.format != null ? roundSortsByAverage(args.format) : undefined,
    );
    if (!preferred) continue;
    results.push(preferred);
  }

  results.sort((a, b) => {
    const aPos = combinedPlace(a) ?? 9999;
    const bPos = combinedPlace(b) ?? 9999;
    if (aPos !== bPos) return aPos - bPos;
    return a.registration_id - b.registration_id;
  });

  const competitorsById = new Map<number, EnrichedLiveCompetitor>();
  for (const competitor of [
    ...args.siblingCompetitors,
    ...args.activeCompetitors,
  ]) {
    competitorsById.set(competitor.id, competitor);
  }

  return {
    results,
    competitors: [...competitorsById.values()],
  };
}
