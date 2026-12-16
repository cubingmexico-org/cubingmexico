import "server-only";

import type { LiveRoundDetails, LiveRoundsResponse } from "./types";
import { isCompetitionFinished } from "@workspace/shared/competition-status";
import { fetchLiveRoundDetails, fetchLiveRounds } from "./wca";
import { isRateLimitError } from "./wca-errors";

/** Responses younger than this are reused without calling WCA again. */
export const ROUND_DETAILS_FRESH_MS = 5_000;
/** On WCA errors (429, 5xx, timeouts) we serve the last good response up to this age. */
/** Fresh window for finished competitions, whose results no longer change. */
export const ROUND_DETAILS_FINISHED_FRESH_MS = 60 * 60_000;
export const ROUND_DETAILS_STALE_MS = 10 * 60_000;

/** Fresh window for a competition's data: long once it has finished, else the default. */
export function finishedFreshMs(
  endDate: string | null | undefined,
): number | undefined {
  return isCompetitionFinished(endDate)
    ? ROUND_DETAILS_FINISHED_FRESH_MS
    : undefined;
}

/** Max simultaneous round-detail requests to WCA across every route and tab. */
const MAX_CONCURRENT_WCA_REQUESTS = 4;

let activeRequests = 0;
const waiting: (() => void)[] = [];

async function withWcaSlot<T>(task: () => Promise<T>): Promise<T> {
  if (activeRequests >= MAX_CONCURRENT_WCA_REQUESTS) {
    await new Promise<void>((resolve) => waiting.push(resolve));
  } else {
    activeRequests += 1;
  }
  try {
    return await task();
  } finally {
    const next = waiting.shift();
    if (next) next();
    else activeRequests -= 1;
  }
}

type Entry = { value: LiveRoundDetails | null; at: number };

const cache = new Map<string, Entry>();
const inflight = new Map<string, Promise<LiveRoundDetails | null>>();

function prune(now: number) {
  for (const [key, entry] of cache) {
    if (now - entry.at > ROUND_DETAILS_STALE_MS) cache.delete(key);
  }
}

/**
 * `fetchLiveRoundDetails` with a short in-memory cache, in-flight de-duplication and
 * a stale fallback. Stats, records, podiums and competitor pages all fan out to every
 * round of a competition on each poll; without this, a few open tabs trip WCA's rate
 * limit (429) and one failed round fails the whole payload.
 */
export async function fetchLiveRoundDetailsCached(
  competitionId: string,
  roundId: string,
  now: () => number = Date.now,
  freshMs: number = ROUND_DETAILS_FRESH_MS,
): Promise<LiveRoundDetails | null> {
  const key = `${competitionId}/${roundId}`;
  const cached = cache.get(key);
  if (cached && now() - cached.at < freshMs) {
    return cached.value;
  }

  const pending = inflight.get(key);
  if (pending) return pending;

  const request = (async () => {
    try {
      const value = await withWcaSlot(() =>
        fetchLiveRoundDetails(competitionId, roundId),
      );
      const at = now();
      cache.set(key, { value, at });
      prune(at);
      return value;
    } catch (error) {
      if (cached && now() - cached.at < ROUND_DETAILS_STALE_MS) {
        return cached.value;
      }
      // No stale round to serve: skip it so the page can render and poll again.
      if (isRateLimitError(error)) return null;
      throw error;
    } finally {
      inflight.delete(key);
    }
  })();

  inflight.set(key, request);
  return request;
}

const roundsCache = new Map<
  string,
  { value: LiveRoundsResponse; at: number }
>();
const roundsInflight = new Map<string, Promise<LiveRoundsResponse>>();

/**
 * `fetchLiveRounds` that always asks WCA (so new rounds show up right away), shares
 * concurrent requests, and falls back to the last good list when WCA errors (for
 * example 429) instead of failing the whole page.
 */
export async function fetchLiveRoundsResilient(
  competitionId: string,
  now: () => number = Date.now,
  /** Reuse the last list without asking WCA while it is younger than this. */
  freshMs?: number,
): Promise<LiveRoundsResponse> {
  const fresh = roundsCache.get(competitionId);
  if (freshMs != null && fresh && now() - fresh.at < freshMs) {
    return fresh.value;
  }
  const pending = roundsInflight.get(competitionId);
  if (pending) return pending;

  const request = (async () => {
    try {
      const value = await fetchLiveRounds(competitionId);
      roundsCache.set(competitionId, { value, at: now() });
      return value;
    } catch (error) {
      const cached = roundsCache.get(competitionId);
      if (cached && now() - cached.at < ROUND_DETAILS_STALE_MS) {
        return cached.value;
      }
      if (isRateLimitError(error)) {
        return { rounds: [] };
      }
      throw error;
    } finally {
      roundsInflight.delete(competitionId);
    }
  })();

  roundsInflight.set(competitionId, request);
  return request;
}

/** Test helper. */
export function clearRoundDetailsCache(): void {
  cache.clear();
  inflight.clear();
  roundsCache.clear();
  roundsInflight.clear();
}
