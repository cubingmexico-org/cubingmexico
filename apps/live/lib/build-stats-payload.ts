import "server-only";

import { db } from "@workspace/db";
import {
  competition,
  event,
  rankAverage,
  rankSingle,
  result,
} from "@workspace/db/schema";
import { and, asc, eq, gt, inArray, lt, ne, sql } from "drizzle-orm";
import { KINCH_SKIPPED_EVENT_IDS } from "@workspace/shared/events";
import { isOfficialEvent } from "@workspace/shared/official-events";
import { buildLiveRecordEntries, roundsWorthFetching } from "./aggregate";
import { fetchEnrichedLiveRoundDetailsBatch } from "./fetch-round-details-batch";
import {
  buildPrStats,
  collectCompetitionBests,
  computeKinchRows,
  type ImprovementRow,
  type KinchRow,
  type NationalBests,
  type PrLeaderRow,
  type PriorBests,
} from "./stats";
import type { LiveCompetitionMeta } from "./types";
import { officialLiveUrl } from "@workspace/shared/live-urls";
import { fetchLiveRounds } from "./wca";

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

function setBests(
  map: PriorBests,
  personId: string,
  eventId: string,
  key: "single" | "average",
  value: number | null,
) {
  if (value == null || value <= 0) return;
  const byEvent = map.get(personId) ?? new Map();
  const bests = byEvent.get(eventId) ?? { single: null, average: null };
  bests[key] = value;
  byEvent.set(eventId, bests);
  map.set(personId, byEvent);
}

/** Each person's best per event from results before `before` (excluding this competition). */
async function getPriorBests(
  competitionId: string,
  before: Date,
  wcaIds: string[],
): Promise<PriorBests> {
  const prior: PriorBests = new Map();
  if (wcaIds.length === 0) return prior;

  const rows = await db
    .select({
      personId: result.personId,
      eventId: result.eventId,
      single: sql<
        number | null
      >`min(${result.best}) filter (where ${result.best} > 0)`,
      average: sql<
        number | null
      >`min(${result.average}) filter (where ${result.average} > 0)`,
    })
    .from(result)
    .innerJoin(competition, eq(result.competitionId, competition.id))
    .where(
      and(
        inArray(result.personId, wcaIds),
        ne(result.competitionId, competitionId),
        lt(competition.startDate, before),
      ),
    )
    .groupBy(result.personId, result.eventId);

  for (const row of rows) {
    setBests(prior, row.personId, row.eventId, "single", Number(row.single));
    setBests(prior, row.personId, row.eventId, "average", Number(row.average));
  }
  return prior;
}

/** Current PBs from the rankings tables, for the given people. */
async function getRankedPbs(wcaIds: string[]): Promise<PriorBests> {
  const pbs: PriorBests = new Map();
  if (wcaIds.length === 0) return pbs;

  const [singles, averages] = await Promise.all([
    db
      .select({
        personId: rankSingle.personId,
        eventId: rankSingle.eventId,
        best: rankSingle.best,
      })
      .from(rankSingle)
      .where(and(inArray(rankSingle.personId, wcaIds), gt(rankSingle.best, 0))),
    db
      .select({
        personId: rankAverage.personId,
        eventId: rankAverage.eventId,
        best: rankAverage.best,
      })
      .from(rankAverage)
      .where(
        and(inArray(rankAverage.personId, wcaIds), gt(rankAverage.best, 0)),
      ),
  ]);

  for (const row of singles) {
    setBests(pbs, row.personId, row.eventId, "single", row.best);
  }
  for (const row of averages) {
    setBests(pbs, row.personId, row.eventId, "average", row.best);
  }
  return pbs;
}

async function getNationalBests(): Promise<NationalBests> {
  const [singles, averages] = await Promise.all([
    db
      .select({
        eventId: rankSingle.eventId,
        best: sql<number>`min(${rankSingle.best})`,
      })
      .from(rankSingle)
      .where(and(eq(rankSingle.countryRank, 1), gt(rankSingle.best, 0)))
      .groupBy(rankSingle.eventId),
    db
      .select({
        eventId: rankAverage.eventId,
        best: sql<number>`min(${rankAverage.best})`,
      })
      .from(rankAverage)
      .where(and(eq(rankAverage.countryRank, 1), gt(rankAverage.best, 0)))
      .groupBy(rankAverage.eventId),
  ]);

  return {
    single: new Map(singles.map((row) => [row.eventId, Number(row.best)])),
    average: new Map(averages.map((row) => [row.eventId, Number(row.best)])),
  };
}

export async function buildLiveStatsPayload(
  competitionId: string,
  meta: LiveCompetitionMeta,
): Promise<LiveStatsPayload> {
  const roundsResponse = await fetchLiveRounds(competitionId);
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

  const [eventRows, prior, rankedPbs, nationalBests] = await Promise.all([
    db
      .select({ id: event.id, name: event.name, rank: event.rank })
      .from(event)
      .where(isOfficialEvent)
      .orderBy(asc(event.rank)),
    startsOn && !Number.isNaN(startsOn.getTime())
      ? getPriorBests(competitionId, startsOn, mexicanWcaIds)
      : Promise.resolve<PriorBests>(new Map()),
    getRankedPbs(mexicanWcaIds),
    getNationalBests(),
  ]);

  const skipped = new Set<string>(KINCH_SKIPPED_EVENT_IDS);
  const kinchEventIds = eventRows
    .map((row) => row.id)
    .filter((id) => !skipped.has(id));

  const kinch = computeKinchRows({
    competitors: mexican,
    dbPbs: rankedPbs,
    nationalBests,
    kinchEventIds,
  });

  const pr = buildPrStats(mexican, prior);

  const eventsWithResults = new Set<string>();
  for (const competitor of competitors) {
    for (const eventId of competitor.events.keys()) {
      eventsWithResults.add(eventId);
    }
  }
  const eventNameById = new Map(eventRows.map((row) => [row.id, row.name]));
  const events = eventRows
    .filter((row) => eventsWithResults.has(row.id))
    .map((row) => ({ id: row.id, name: eventNameById.get(row.id) ?? row.id }));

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
