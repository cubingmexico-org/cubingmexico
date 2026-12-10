import "server-only";

import { enrichLiveRoundDetails } from "./enrich";
import { loadSameDayRecordContext } from "./same-day-context";
import type { EnrichedLiveRoundDetails, LiveCompetitionMeta } from "./types";
import { fetchLiveRoundDetails } from "./wca";

const DEFAULT_CONCURRENCY = 6;

/**
 * Fetch and enrich live round details with bounded concurrency.
 * Unavailable rounds (null) are skipped.
 */
export async function fetchEnrichedLiveRoundDetailsBatch(
  competitionId: string,
  roundIds: readonly string[],
  meta: Pick<LiveCompetitionMeta, "name" | "scoretakingSoftware">,
  concurrency = DEFAULT_CONCURRENCY,
): Promise<EnrichedLiveRoundDetails[]> {
  if (roundIds.length === 0) return [];

  const sameDay = await loadSameDayRecordContext(competitionId);
  const limit = Math.max(1, concurrency);
  const results: EnrichedLiveRoundDetails[] = [];
  let index = 0;

  async function worker() {
    while (index < roundIds.length) {
      const current = index;
      index += 1;
      const roundId = roundIds[current]!;
      const round = await fetchLiveRoundDetails(competitionId, roundId);
      if (!round) continue;
      const enriched = await enrichLiveRoundDetails(round, {
        competitionName: meta.name,
        scoretakingSoftware: meta.scoretakingSoftware,
        sameDay,
      });
      results.push(enriched);
    }
  }

  await Promise.all(
    Array.from({ length: Math.min(limit, roundIds.length) }, () => worker()),
  );

  return results;
}
