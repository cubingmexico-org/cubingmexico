import type { EnrichedLiveCompetitor, EnrichedLiveResult } from "./types";

type WcifRoundLike = {
  id?: string;
  linkedRounds?: string[] | null;
};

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

  for (const event of events) {
    for (const round of event.rounds ?? []) {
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

/**
 * Prefer the active round's row when both exist; otherwise the row with attempts.
 */
export function preferDualResult(
  active: EnrichedLiveResult | undefined,
  sibling: EnrichedLiveResult | undefined,
): EnrichedLiveResult | null {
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
