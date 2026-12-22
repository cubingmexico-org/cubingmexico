import "server-only";

import { db, withDbRetry } from "@workspace/db";
import { competition } from "@workspace/db/schema";
import { and, eq, gte, lte, ne } from "drizzle-orm";
import { cacheLife } from "next/cache";
import { getPublicWcif } from "@/lib/public-wcif";
import { extractRoundEndDayKeysByRoundId } from "@workspace/shared/competition-round-dates";
import { reportError } from "@workspace/shared/report-error";
import { enrichLiveRoundDetails, prefetchPersonLookups } from "./enrich";
import { liveRoundEventId } from "./format";
import { roundsWorthFetching } from "./aggregate";
import type {
  RecordResultType,
  SameDayRecordContext,
  SameDayReferenceEntry,
} from "./same-day-records";
import type { EnrichedLiveRoundDetails, LiveRoundDetails } from "./types";
import { usesClassicWcaLive } from "@workspace/shared/live-urls";
import {
  fetchLiveRoundDetailsCached,
  fetchLiveRoundsResilient,
  finishedFreshMs,
} from "./round-details-cache";
import { fetchLiveCompetitionMeta } from "./wca";
import { isRateLimitError } from "./wca-errors";

const REFERENCE_CONCURRENCY = 4;

/** Mexican competitions whose dates overlap with `competitionId` (excluding it). */
async function getOverlappingCompetitionIds(
  competitionId: string,
): Promise<string[]> {
  const [current] = await withDbRetry(() =>
    db
      .select({
        startDate: competition.startDate,
        endDate: competition.endDate,
      })
      .from(competition)
      .where(eq(competition.id, competitionId))
      .limit(1),
  );
  if (!current) return [];

  const rows = await withDbRetry(() =>
    db
      .select({ id: competition.id })
      .from(competition)
      .where(
        and(
          eq(competition.countryId, "Mexico"),
          ne(competition.id, competitionId),
          lte(competition.startDate, current.endDate),
          gte(competition.endDate, current.startDate),
        ),
      ),
  );
  return rows.map((row) => row.id);
}

function toReferenceEntries(
  competitionId: string,
  dayKeyByRoundId: Map<string, string>,
  rounds: EnrichedLiveRoundDetails[],
): SameDayReferenceEntry[] {
  const entries: SameDayReferenceEntry[] = [];

  for (const round of rounds) {
    const dayKey = dayKeyByRoundId.get(round.id);
    if (!dayKey) continue;
    const competitors = new Map(round.competitors.map((c) => [c.id, c]));

    for (const result of round.results) {
      const competitor = competitors.get(result.registration_id);
      if (!competitor) continue;

      const push = (
        type: RecordResultType,
        value: number,
        regionalTag: string | null,
        stateRecord: boolean,
        femaleRecord: string | null | undefined,
      ) => {
        if (value <= 0 || (!regionalTag && !stateRecord && !femaleRecord)) {
          return;
        }
        entries.push({
          competitionId,
          eventId: result.event_id,
          dayKey,
          type,
          value,
          countryIso2: competitor.country_iso2,
          stateId: competitor.stateId,
          regionalTag,
          stateRecord,
          gender: competitor.gender ?? null,
          femaleRecord: femaleRecord ?? null,
        });
      };

      push(
        "single",
        result.best,
        result.single_record_tag,
        result.stateSingleRecord === "SR",
        result.femaleSingleRecord,
      );
      push(
        "average",
        result.average,
        result.average_record_tag,
        result.stateAverageRecord === "SR",
        result.femaleAverageRecord,
      );
    }
  }

  return entries;
}

/**
 * Record-candidate results of one other competition, keyed by calendar day.
 * Briefly cached: every live view of a competition that overlaps with it needs it.
 */
async function getCompetitionReference(
  competitionId: string,
  /** Only rounds on these calendar days and in these events can matter. */
  days: string[],
  eventIds: string[],
): Promise<SameDayReferenceEntry[]> {
  "use cache";
  cacheLife("seconds");

  // Errors thrown out of a "use cache" function lose their type and message in
  // production builds, so classify and report them here.
  try {
    return await buildCompetitionReference(competitionId, days, eventIds);
  } catch (error) {
    if (!isRateLimitError(error)) {
      reportError(error, { competitionId });
    }
    return [];
  }
}

async function buildCompetitionReference(
  competitionId: string,
  days: string[],
  eventIds: string[],
): Promise<SameDayReferenceEntry[]> {
  const meta = await fetchLiveCompetitionMeta(competitionId);
  if (!meta || usesClassicWcaLive(meta.scoretakingSoftware)) return [];

  const [roundsResponse, wcif] = await Promise.all([
    fetchLiveRoundsResilient(
      competitionId,
      Date.now,
      finishedFreshMs(meta.endDate),
    ),
    getPublicWcif(competitionId).catch(() => null),
  ]);
  const dayKeyByRoundId = extractRoundEndDayKeysByRoundId(
    wcif as Parameters<typeof extractRoundEndDayKeysByRoundId>[0],
  );
  if (dayKeyByRoundId.size === 0) return [];

  const daySet = new Set(days);
  const eventSet = new Set(eventIds);
  const roundIds = roundsWorthFetching(roundsResponse.rounds).filter(
    (id) =>
      daySet.has(dayKeyByRoundId.get(id) ?? "") &&
      eventSet.has(liveRoundEventId(id)),
  );
  const raw: LiveRoundDetails[] = [];
  let index = 0;
  async function worker() {
    while (index < roundIds.length) {
      const roundId = roundIds[index++]!;
      const round = await fetchLiveRoundDetailsCached(
        competitionId,
        roundId,
        Date.now,
        finishedFreshMs(meta!.endDate),
      );
      if (round) raw.push(round);
    }
  }
  await Promise.all(
    Array.from(
      { length: Math.min(REFERENCE_CONCURRENCY, roundIds.length) },
      () => worker(),
    ),
  );

  await prefetchPersonLookups(raw).catch(() => undefined);
  const enriched: EnrichedLiveRoundDetails[] = await Promise.all(
    raw.map((round) =>
      enrichLiveRoundDetails(round, {
        competitionName: meta.name,
        scoretakingSoftware: meta.scoretakingSoftware,
      }),
    ),
  );

  return toReferenceEntries(competitionId, dayKeyByRoundId, enriched);
}

/**
 * Same-calendar-day context for `competitionId`: the local day of each of its
 * rounds, plus record candidates from other Mexican competitions held on those
 * days. Returns null when it can't be computed (callers fall back to the
 * competition's own tags).
 */
const SAME_DAY_FRESH_MS = 60_000;
const SAME_DAY_STALE_MS = 30 * 60_000;
type SameDayEntry = {
  promise: Promise<SameDayRecordContext | null>;
  at: number;
  refreshing: boolean;
};
const sameDayCache = new Map<string, SameDayEntry>();

/**
 * Same-day context is expensive (it reads every overlapping competition) but changes
 * slowly, so serve it from memory: fresh for a minute, then stale-while-revalidate.
 */
export function loadSameDayRecordContext(
  competitionId: string,
  /** Reuse the context for this long (finished competitions no longer change). */
  freshMs: number = SAME_DAY_FRESH_MS,
): Promise<SameDayRecordContext | null> {
  const cached = sameDayCache.get(competitionId);
  const age = cached ? Date.now() - cached.at : Infinity;

  if (cached && age < freshMs) return cached.promise;

  if (cached && age < Math.max(SAME_DAY_STALE_MS, freshMs)) {
    if (!cached.refreshing) {
      cached.refreshing = true;
      void computeSameDayRecordContext(competitionId).then((context) => {
        if (context) {
          sameDayCache.set(competitionId, {
            promise: Promise.resolve(context),
            at: Date.now(),
            refreshing: false,
          });
        } else {
          cached.refreshing = false;
        }
      });
    }
    return cached.promise;
  }

  const promise = computeSameDayRecordContext(competitionId);
  sameDayCache.set(competitionId, {
    promise,
    at: Date.now(),
    refreshing: false,
  });
  return promise;
}

async function computeSameDayRecordContext(
  competitionId: string,
): Promise<SameDayRecordContext | null> {
  try {
    const wcif = await getPublicWcif(competitionId).catch(() => null);
    const dayKeyByRoundId = extractRoundEndDayKeysByRoundId(
      wcif as Parameters<typeof extractRoundEndDayKeysByRoundId>[0],
    );
    if (dayKeyByRoundId.size === 0) return null;

    const otherIds = await getOverlappingCompetitionIds(competitionId);
    const days = new Set(dayKeyByRoundId.values());
    const eventIds = [
      ...new Set([...dayKeyByRoundId.keys()].map(liveRoundEventId)),
    ].sort();

    const references = await Promise.all(
      otherIds.map((id) =>
        getCompetitionReference(id, [...days].sort(), eventIds).catch(
          () => [] as SameDayReferenceEntry[],
        ),
      ),
    );

    return {
      dayKeyByRoundId: Object.fromEntries(dayKeyByRoundId),
      reference: references.flat().filter((entry) => days.has(entry.dayKey)),
    };
  } catch (error) {
    if (!isRateLimitError(error)) {
      reportError(error, { competitionId });
    }
    return null;
  }
}
