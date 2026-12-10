import "server-only";

import { db } from "@workspace/db";
import { competition } from "@workspace/db/schema";
import { and, eq, gte, lte, ne } from "drizzle-orm";
import { cacheLife } from "next/cache";
import { getPublicWcif } from "@/lib/public-wcif";
import { extractRoundEndDayKeysByRoundId } from "@workspace/shared/competition-round-dates";
import { reportError } from "@workspace/shared/report-error";
import { enrichLiveRoundDetails } from "./enrich";
import { roundsWorthFetching } from "./aggregate";
import type {
  RecordResultType,
  SameDayRecordContext,
  SameDayReferenceEntry,
} from "./same-day-records";
import type { EnrichedLiveRoundDetails } from "./types";
import { usesClassicWcaLive } from "@workspace/shared/live-urls";
import {
  fetchLiveCompetitionMeta,
  fetchLiveRoundDetails,
  fetchLiveRounds,
} from "./wca";

const REFERENCE_CONCURRENCY = 4;

/** Mexican competitions whose dates overlap with `competitionId` (excluding it). */
async function getOverlappingCompetitionIds(
  competitionId: string,
): Promise<string[]> {
  const [current] = await db
    .select({
      startDate: competition.startDate,
      endDate: competition.endDate,
    })
    .from(competition)
    .where(eq(competition.id, competitionId))
    .limit(1);
  if (!current) return [];

  const rows = await db
    .select({ id: competition.id })
    .from(competition)
    .where(
      and(
        eq(competition.countryId, "Mexico"),
        ne(competition.id, competitionId),
        lte(competition.startDate, current.endDate),
        gte(competition.endDate, current.startDate),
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
      ) => {
        if (value <= 0 || (!regionalTag && !stateRecord)) return;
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
        });
      };

      push(
        "single",
        result.best,
        result.single_record_tag,
        result.stateSingleRecord === "SR",
      );
      push(
        "average",
        result.average,
        result.average_record_tag,
        result.stateAverageRecord === "SR",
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
): Promise<SameDayReferenceEntry[]> {
  "use cache";
  cacheLife("seconds");

  const meta = await fetchLiveCompetitionMeta(competitionId);
  if (!meta || usesClassicWcaLive(meta.scoretakingSoftware)) return [];

  const [roundsResponse, wcif] = await Promise.all([
    fetchLiveRounds(competitionId),
    getPublicWcif(competitionId).catch(() => null),
  ]);
  const dayKeyByRoundId = extractRoundEndDayKeysByRoundId(
    wcif as Parameters<typeof extractRoundEndDayKeysByRoundId>[0],
  );
  if (dayKeyByRoundId.size === 0) return [];

  const roundIds = roundsWorthFetching(roundsResponse.rounds);
  const enriched: EnrichedLiveRoundDetails[] = [];
  let index = 0;
  async function worker() {
    while (index < roundIds.length) {
      const roundId = roundIds[index++]!;
      const round = await fetchLiveRoundDetails(competitionId, roundId);
      if (!round) continue;
      enriched.push(
        await enrichLiveRoundDetails(round, {
          competitionName: meta!.name,
          scoretakingSoftware: meta!.scoretakingSoftware,
        }),
      );
    }
  }
  await Promise.all(
    Array.from(
      { length: Math.min(REFERENCE_CONCURRENCY, roundIds.length) },
      () => worker(),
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
export async function loadSameDayRecordContext(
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

    const references = await Promise.all(
      otherIds.map((id) =>
        getCompetitionReference(id).catch((error) => {
          reportError(error, { competitionId: id });
          return [] as SameDayReferenceEntry[];
        }),
      ),
    );

    return {
      dayKeyByRoundId: Object.fromEntries(dayKeyByRoundId),
      reference: references.flat().filter((entry) => days.has(entry.dayKey)),
    };
  } catch (error) {
    reportError(error, { competitionId });
    return null;
  }
}
