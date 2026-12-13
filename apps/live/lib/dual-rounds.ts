import { parseLiveRoundId } from "./format";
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

/** True when scoretaking places show a dual-round combined rank. */
export function resultsLookDual(
  results: readonly {
    local_pos?: number | null;
    global_pos?: number | null;
  }[],
): boolean {
  return results.some(
    (result) =>
      result.local_pos != null &&
      result.global_pos != null &&
      result.local_pos !== result.global_pos,
  );
}

/**
 * Sibling of a Dual pair (Reg 9v1: first two rounds of an event).
 * Prefer the ordered rounds list when available; otherwise only r1↔r2.
 */
export function inferDualSiblingRoundId(
  roundId: string,
  allRoundIds: readonly string[] = [],
): string | null {
  const parsed = parseLiveRoundId(roundId);
  if (!parsed) return null;

  const eventRounds = allRoundIds
    .map((id) => {
      const p = parseLiveRoundId(id);
      return p && p.eventId === parsed.eventId ? { id, ...p } : null;
    })
    .filter((p): p is { id: string; eventId: string; roundNumber: number } =>
      Boolean(p),
    )
    .sort((a, b) => a.roundNumber - b.roundNumber);

  if (eventRounds.length >= 2) {
    const first = eventRounds[0]!;
    const second = eventRounds[1]!;
    if (roundId === first.id) return second.id;
    if (roundId === second.id) return first.id;
    return null;
  }

  if (parsed.roundNumber === 1) return `${parsed.eventId}-r2`;
  if (parsed.roundNumber === 2) return `${parsed.eventId}-r1`;
  return null;
}

/**
 * Prefer WCIF links; when absent (common after the meet), use live dual ranks
 * plus first-two-rounds inference.
 */
export function resolveLinkedRoundId(args: {
  roundId: string;
  wcifLinkedRoundId: string | null | undefined;
  allRoundIds?: readonly string[];
  results: readonly {
    local_pos?: number | null;
    global_pos?: number | null;
  }[];
}): string | null {
  if (args.wcifLinkedRoundId) return args.wcifLinkedRoundId;
  if (!resultsLookDual(args.results)) return null;
  return inferDualSiblingRoundId(args.roundId, args.allRoundIds ?? []);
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

function roundNumberOf(result: EnrichedLiveResult): number {
  return parseLiveRoundId(result.round_wcif_id)?.roundNumber ?? 0;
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

/** One table row in WCA Live–style combined dual view. */
export type CombinedDualRow = {
  result: EnrichedLiveResult;
  registrationId: number;
  /** Place / name / region only render on the first row of a competitor group. */
  isFirstInGroup: boolean;
  place: number | null;
};

/**
 * Stack both dual rounds per competitor (higher round number first), sorted by
 * combined place — matches WCA Live “Show combined results”.
 */
export function buildCombinedDualRows(args: {
  activeResults: readonly EnrichedLiveResult[];
  activeCompetitors: readonly EnrichedLiveCompetitor[];
  siblingResults: readonly EnrichedLiveResult[];
  siblingCompetitors: readonly EnrichedLiveCompetitor[];
  format?: string | null;
}): {
  rows: CombinedDualRow[];
  competitors: EnrichedLiveCompetitor[];
} {
  const byReg = new Map<number, EnrichedLiveResult[]>();
  for (const result of [...args.activeResults, ...args.siblingResults]) {
    const list = byReg.get(result.registration_id) ?? [];
    list.push(result);
    byReg.set(result.registration_id, list);
  }

  const byAverage =
    args.format != null ? roundSortsByAverage(args.format) : undefined;

  const groups = [...byReg.entries()].map(([registrationId, results]) => {
    const preferred = preferDualResult(results[0], results[1], byAverage);
    const place = preferred ? combinedPlace(preferred) : null;
    const ordered = [...results].sort(
      (a, b) => roundNumberOf(b) - roundNumberOf(a),
    );
    return { registrationId, place, results: ordered };
  });

  groups.sort((a, b) => {
    const aPos = a.place ?? 9999;
    const bPos = b.place ?? 9999;
    if (aPos !== bPos) return aPos - bPos;
    return a.registrationId - b.registrationId;
  });

  const rows: CombinedDualRow[] = [];
  for (const group of groups) {
    group.results.forEach((result, index) => {
      rows.push({
        result,
        registrationId: group.registrationId,
        isFirstInGroup: index === 0,
        place: group.place,
      });
    });
  }

  const competitorsById = new Map<number, EnrichedLiveCompetitor>();
  for (const competitor of [
    ...args.siblingCompetitors,
    ...args.activeCompetitors,
  ]) {
    competitorsById.set(competitor.id, competitor);
  }

  return {
    rows,
    competitors: [...competitorsById.values()],
  };
}
