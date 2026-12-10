import "server-only";

import { db } from "@workspace/db";
import { event } from "@workspace/db/schema";
import { asc } from "drizzle-orm";
import { KINCH_SKIPPED_EVENT_IDS } from "@workspace/shared/events";
import { isOfficialEvent } from "@workspace/shared/official-events";
import { buildLiveRecordEntries, roundsWorthFetching } from "./aggregate";
import { fetchEnrichedLiveRoundDetailsBatch } from "./fetch-round-details-batch";
import { getPriorBests } from "./prior-bests";
import {
  buildPrStats,
  collectCompetitionBests,
  computeKinchRows,
  type ImprovementRow,
  type KinchRow,
  type PrLeaderRow,
  type PriorBests,
} from "./stats";
import type { LiveCompetitionMeta } from "./types";
import { officialLiveUrl } from "@workspace/shared/live-urls";
import {
  fetchLiveRoundsResilient,
  finishedFreshMs,
} from "./round-details-cache";

export type LiveStatsPayload = {
  competition: LiveCompetitionMeta;
  summary: {
    competitors: number;
    mexicanCompetitors: number;
    prs: number;
    competitorsWithPrs: number;
    records: number;
  };
  /** Events that have results, ordered like official WCA events. */
  events: { id: string; name: string }[];
  kinch: KinchRow[];
  prLeaders: PrLeaderRow[];
  improvements: ImprovementRow[];
  officialLiveUrl: string;
};

const MAX_IMPROVEMENTS = 10;

export async function buildLiveStatsPayload(
  competitionId: string,
  meta: LiveCompetitionMeta,
): Promise<LiveStatsPayload> {
  const roundsResponse = await fetchLiveRoundsResilient(
    competitionId,
    Date.now,
    finishedFreshMs(meta.endDate),
  );
  const roundIds = roundsWorthFetching(roundsResponse.rounds);
  const enriched = await fetchEnrichedLiveRoundDetailsBatch(
    competitionId,
    roundIds,
    meta,
  );

  const competitorMap = collectCompetitionBests(enriched);
  const competitors = [...competitorMap.values()];
  const mexican = competitors.filter((c) => c.countryIso2 === "MX");
  const mexicanWcaIds = mexican.flatMap((c) => (c.wcaId ? [c.wcaId] : []));

  const startsOn = meta.startDate
    ? new Date(`${meta.startDate}T00:00:00.000Z`)
    : null;

  const [eventRows, prior] = await Promise.all([
    db
      .select({ id: event.id, name: event.name, rank: event.rank })
      .from(event)
      .where(isOfficialEvent)
      .orderBy(asc(event.rank)),
    startsOn && !Number.isNaN(startsOn.getTime())
      ? getPriorBests(competitionId, startsOn, mexicanWcaIds)
      : Promise.resolve<PriorBests>(new Map()),
  ]);

  // Kinch only uses this competition's results (like Comp-Kinch): every event with
  // results, each scored against the best result among all competitors.
  const eventIdsWithResults = new Set<string>();
  for (const competitor of competitors) {
    for (const eventId of competitor.events.keys()) {
      eventIdsWithResults.add(eventId);
    }
  }
  const skipped = new Set<string>(KINCH_SKIPPED_EVENT_IDS);
  const events = eventRows
    .filter((row) => eventIdsWithResults.has(row.id) && !skipped.has(row.id))
    .map((row) => ({ id: row.id, name: row.name }));

  const kinch = computeKinchRows({
    competitors,
    kinchEventIds: events.map((e) => e.id),
  });

  const pr = buildPrStats(mexican, prior);

  return {
    competition: meta,
    summary: {
      competitors: competitors.length,
      mexicanCompetitors: mexican.length,
      prs: pr.total,
      competitorsWithPrs: pr.leaders.length,
      records: buildLiveRecordEntries(enriched).length,
    },
    events,
    kinch,
    prLeaders: pr.leaders,
    improvements: pr.improvements.slice(0, MAX_IMPROVEMENTS),
    officialLiveUrl: officialLiveUrl(competitionId, meta.scoretakingSoftware),
  };
}
