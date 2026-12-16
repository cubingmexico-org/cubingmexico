import "server-only";

import { reportError } from "@workspace/shared/report-error";
import { enrichLiveRoundDetails, prefetchPersonLookups } from "./enrich";
import { loadSameDayRecordContext } from "./same-day-context";
import type {
  EnrichedLiveRoundDetails,
  LiveCompetitionMeta,
  LiveRoundDetails,
} from "./types";
import { isRateLimitError } from "./wca-errors";
import { isCompetitionFinished } from "@workspace/shared/competition-status";
import {
  ROUND_DETAILS_FINISHED_FRESH_MS,
  fetchLiveRoundDetailsCached,
  finishedFreshMs,
} from "./round-details-cache";

const DEFAULT_CONCURRENCY = 6;

/**
 * Enriching a round costs several database queries. The cached WCA response is the
 * same object while it is fresh, so reuse its enriched form for a short while.
 */
const ENRICHED_MEMO_MS = 15_000;
const enrichedMemo = new WeakMap<
  LiveRoundDetails,
  { enriched: EnrichedLiveRoundDetails; at: number }
>();

/**
 * Fetch and enrich live round details with bounded concurrency.
 * Unavailable rounds (null) are skipped.
 */
export async function fetchEnrichedLiveRoundDetailsBatch(
  competitionId: string,
  roundIds: readonly string[],
  meta: Pick<LiveCompetitionMeta, "name" | "scoretakingSoftware" | "endDate">,
  concurrency = DEFAULT_CONCURRENCY,
  options: {
    /** Fresh window for a given round (ignored for finished competitions). */
    freshMsForRound?: (roundId: string) => number | undefined;
  } = {},
): Promise<EnrichedLiveRoundDetails[]> {
  if (roundIds.length === 0) return [];

  // Same-day context (other competitions' records) is slow; start it now and let the
  // WCA fetches below run in parallel, only awaiting it right before enriching.
  const sameDayPromise = loadSameDayRecordContext(
    competitionId,
    finishedFreshMs(meta.endDate),
  );
  const limit = Math.max(1, concurrency);
  const finished = isCompetitionFinished(meta.endDate);
  let failures = 0;
  let lastError: unknown = null;

  function fail(error: unknown) {
    // WCA rate limiting (429) or a transient error with nothing cached for this
    // round: keep going with the rounds we have; the next poll retries it.
    failures += 1;
    lastError = error;
    // Rate limits are expected under load and retried on the next poll.
    if (!isRateLimitError(error)) reportError(error);
  }

  // Phase 1: fetch every round from WCA (bounded concurrency).
  const fetched: (LiveRoundDetails | null)[] = roundIds.map(() => null);
  let index = 0;
  async function worker() {
    while (index < roundIds.length) {
      const current = index;
      index += 1;
      const roundId = roundIds[current]!;
      try {
        fetched[current] = await fetchLiveRoundDetailsCached(
          competitionId,
          roundId,
          Date.now,
          finished
            ? ROUND_DETAILS_FINISHED_FRESH_MS
            : options.freshMsForRound?.(roundId),
        );
      } catch (error) {
        fail(error);
      }
    }
  }
  await Promise.all(
    Array.from({ length: Math.min(limit, roundIds.length) }, () => worker()),
  );

  // Phase 2: look up everyone's state once, then enrich all rounds in parallel.
  const memoized = new Map<LiveRoundDetails, EnrichedLiveRoundDetails>();
  const pending: LiveRoundDetails[] = [];
  for (const round of fetched) {
    if (!round) continue;
    const memo = enrichedMemo.get(round);
    if (memo && Date.now() - memo.at < ENRICHED_MEMO_MS) {
      memoized.set(round, memo.enriched);
    } else {
      pending.push(round);
    }
  }

  const enrichedByRound = new Map<LiveRoundDetails, EnrichedLiveRoundDetails>(
    memoized,
  );
  if (pending.length > 0) {
    try {
      const sameDay = await sameDayPromise;
      await prefetchPersonLookups(pending).catch(() => undefined);
      await Promise.all(
        pending.map(async (round) => {
          try {
            const enriched = await enrichLiveRoundDetails(round, {
              competitionName: meta.name,
              scoretakingSoftware: meta.scoretakingSoftware,
              sameDay,
            });
            enrichedMemo.set(round, { enriched, at: Date.now() });
            enrichedByRound.set(round, enriched);
          } catch (error) {
            fail(error);
          }
        }),
      );
    } catch (error) {
      fail(error);
    }
  }

  const results: EnrichedLiveRoundDetails[] = [];
  for (const round of fetched) {
    const enriched = round ? enrichedByRound.get(round) : undefined;
    if (enriched) results.push(enriched);
  }

  if (failures > 0 && results.length === 0) {
    // First load with nothing cached: a 429 should degrade the page, not crash it.
    if (isRateLimitError(lastError)) return [];
    throw lastError;
  }

  return results;
}
