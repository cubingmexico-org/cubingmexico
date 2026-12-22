"use cache";

import "server-only";
import { db } from "@workspace/db";
import {
  competition,
  event,
  person,
  result,
  state,
} from "@workspace/db/schema";
import type { Competition } from "@/types/wca";
import { eventNames, SINGLE_EVENTS } from "@workspace/shared/events";
import { wcaFetch } from "@workspace/wca";
import { and, countDistinct, eq, gt, inArray, or } from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";

export interface CompetitionResultRow {
  resultId: string;
  eventId: string;
  eventName: string;
  eventRank: number;
  personId: string;
  personName: string | null;
  personState: string | null;
  roundTypeId: string | null;
  position: number | null;
  globalPos: number | null;
  isDual: boolean;
  best: number;
  average: number;
  solves: number[];
}

export async function getWcaCompetitionData(
  competitionId: string,
): Promise<Competition | null> {
  // v3: soft-fail transient WCA errors (429/5xx/timeout) with a short TTL so
  // pages degrade instead of 500ing into Sentry; success still caches for weeks.
  cacheTag(`wca-competition-data-v3-${competitionId}`);

  let response: Response;
  try {
    response = await wcaFetch(`/api/v0/competitions/${competitionId}`);
  } catch {
    cacheLife("minutes");
    return null;
  }

  if (response.status === 404) {
    cacheLife("minutes");
    return null;
  }

  // Rate limits and upstream outages: soft-fail briefly. Other 4xx stay loud.
  if (response.status === 429 || response.status >= 500) {
    cacheLife("minutes");
    return null;
  }

  if (!response.ok) {
    throw new Error(
      `Failed to fetch WCA competition ${competitionId}: ${response.status} ${response.statusText}`,
    );
  }

  cacheLife("weeks");
  return response.json();
}

/**
 * WCA public WCIF (schedule with activity times). Throws on 404 and other
 * unexpected failures so a missing WCIF is never cached as a success.
 * Rate limits and upstream outages soft-fail briefly.
 */
export async function getPublicWcif(
  competitionId: string,
): Promise<unknown | null> {
  cacheTag(`wca-wcif-public-${competitionId}`);

  let response: Response;
  try {
    response = await wcaFetch(
      `/api/v0/competitions/${competitionId}/wcif/public`,
    );
  } catch {
    cacheLife("minutes");
    return null;
  }

  if (response.status === 429 || response.status >= 500) {
    cacheLife("minutes");
    return null;
  }

  if (!response.ok) {
    throw new Error(
      `Failed to fetch WCIF for ${competitionId}: ${response.status} ${response.statusText}`,
    );
  }

  cacheLife("hours");
  return response.json();
}

/** Cubing México Neon `competitions.logo` (UploadThing / imported URL). */
export async function getCompetitionLogo(
  competitionId: string,
): Promise<string | null> {
  cacheLife("weeks");
  cacheTag(`competition-logo-${competitionId}`);

  const row = await db.query.competition.findFirst({
    where: eq(competition.id, competitionId),
    columns: { logo: true },
  });
  const logo = row?.logo?.trim();
  return logo || null;
}

export interface OddsEventCompetitor {
  wcaId: string;
  name: string | null;
  globalPos: number | null;
}

export interface OddsEventCompetitors {
  eventId: string;
  eventName: string;
  /** Distinct competitors in this event, best global position first */
  competitors: OddsEventCompetitor[];
}

/** Events the odds simulator cannot model (multi-blind has no solve-level distribution here). */
const ODDS_EXCLUDED_EVENTS = new Set(["333mbf"]);
const SINGLE_EVENT_SET = new Set<string>(SINGLE_EVENTS);

interface WcifPersonalBest {
  eventId: string;
  type: "single" | "average";
  worldRanking?: number;
}

interface WcifPerson {
  name?: string;
  wcaId?: string | null;
  registration?: {
    status?: string;
    eventIds?: string[];
  } | null;
  personalBests?: WcifPersonalBest[];
}

interface PublicWcifForOdds {
  events?: Array<{ id: string }>;
  persons?: WcifPerson[];
}

function wcifSeedRank(personRow: WcifPerson, eventId: string): number {
  const pbs = personRow.personalBests;
  if (!pbs?.length) return Number.POSITIVE_INFINITY;
  const preferredType = SINGLE_EVENT_SET.has(eventId) ? "single" : "average";
  const preferred = pbs.find(
    (pb) => pb.eventId === eventId && pb.type === preferredType,
  );
  if (preferred?.worldRanking && preferred.worldRanking > 0) {
    return preferred.worldRanking;
  }
  const fallback = pbs.find((pb) => pb.eventId === eventId);
  if (fallback?.worldRanking && fallback.worldRanking > 0) {
    return fallback.worldRanking;
  }
  return Number.POSITIVE_INFINITY;
}

function extractOddsEventsFromWcif(
  wcif: PublicWcifForOdds | null,
): OddsEventCompetitors[] {
  if (!wcif?.persons?.length) return [];

  const eventOrder = new Map<string, number>();
  wcif.events?.forEach((ev, idx) => eventOrder.set(ev.id, idx));

  const byEvent = new Map<
    string,
    Array<{ competitor: OddsEventCompetitor; seed: number }>
  >();

  for (const p of wcif.persons) {
    if (p.registration?.status !== "accepted" || !p.wcaId) continue;
    for (const eventId of p.registration.eventIds ?? []) {
      if (ODDS_EXCLUDED_EVENTS.has(eventId)) continue;
      let list = byEvent.get(eventId);
      if (!list) {
        list = [];
        byEvent.set(eventId, list);
      }
      if (!list.some((item) => item.competitor.wcaId === p.wcaId)) {
        list.push({
          competitor: {
            wcaId: p.wcaId,
            name: p.name ?? null,
            globalPos: null,
          },
          seed: wcifSeedRank(p, eventId),
        });
      }
    }
  }

  return Array.from(byEvent.entries())
    .filter(([, list]) => list.length >= 2)
    .sort(
      ([a], [b]) =>
        (eventOrder.get(a) ?? Number.MAX_SAFE_INTEGER) -
        (eventOrder.get(b) ?? Number.MAX_SAFE_INTEGER),
    )
    .map(([eventId, list]) => ({
      eventId,
      eventName: eventNames[eventId] ?? eventId,
      competitors: list
        .sort((a, b) => {
          if (a.seed !== b.seed) return a.seed - b.seed;
          return (a.competitor.name ?? a.competitor.wcaId).localeCompare(
            b.competitor.name ?? b.competitor.wcaId,
          );
        })
        .map((item) => item.competitor),
    }));
}

/**
 * Every event with at least two competitors at this competition, used by the
 * Competition Odds tab to build per-event simulations. Uses imported results
 * for past competitions, falling back to accepted WCIF registrants for
 * upcoming ones.
 */
export async function getCompetitionOddsEvents(
  competitionId: string,
): Promise<OddsEventCompetitors[]> {
  cacheTag(`competition-odds-events-${competitionId}`);

  const rows = await db
    .select({
      eventId: result.eventId,
      eventName: event.name,
      eventRank: event.rank,
      personId: result.personId,
      personName: person.name,
      globalPos: result.globalPos,
    })
    .from(result)
    .innerJoin(event, eq(result.eventId, event.id))
    .innerJoin(person, eq(result.personId, person.wcaId))
    .where(eq(result.competitionId, competitionId))
    .orderBy(event.rank, result.globalPos);

  if (rows.length === 0) {
    cacheLife("hours");
    const wcif = (await getPublicWcif(competitionId).catch(
      () => null,
    )) as PublicWcifForOdds | null;
    return extractOddsEventsFromWcif(wcif);
  }

  cacheLife("weeks");

  const byEvent = new Map<string, OddsEventCompetitors>();

  for (const row of rows) {
    if (ODDS_EXCLUDED_EVENTS.has(row.eventId)) continue;

    let entry = byEvent.get(row.eventId);
    if (!entry) {
      entry = {
        eventId: row.eventId,
        eventName: row.eventName,
        competitors: [],
      };
      byEvent.set(row.eventId, entry);
    }

    // Rows are ordered by global position, so the first occurrence is the best one.
    if (!entry.competitors.some((c) => c.wcaId === row.personId)) {
      entry.competitors.push({
        wcaId: row.personId,
        name: row.personName,
        globalPos: row.globalPos,
      });
    }
  }

  return Array.from(byEvent.values()).filter(
    (entry) => entry.competitors.length >= 2,
  );
}

export async function getCompetitionMainEventResults(
  competitionId: string,
  mainEventId?: string | null,
) {
  cacheLife("weeks");
  cacheTag(`competition-main-event-results-${competitionId}`);

  return await db.transaction(async (tx) => {
    const competitorCountRow = await tx
      .select({ value: countDistinct(result.personId) })
      .from(result)
      .where(eq(result.competitionId, competitionId));

    const competitorCount = competitorCountRow[0]?.value ?? 0;
    const hasResults = competitorCount > 0;

    if (!mainEventId) {
      return {
        hasResults,
        competitorCount,
        mainEventResults: [] as CompetitionResultRow[],
      };
    }

    const mainEventResults = await tx
      .select({
        resultId: result.id,
        eventId: result.eventId,
        eventName: event.name,
        eventRank: event.rank,
        personId: result.personId,
        personName: person.name,
        personState: state.name,
        roundTypeId: result.roundTypeId,
        position: result.pos,
        globalPos: result.globalPos,
        isDual: result.isDual,
        best: result.best,
        average: result.average,
      })
      .from(result)
      .innerJoin(event, eq(result.eventId, event.id))
      .innerJoin(person, eq(result.personId, person.wcaId))
      .leftJoin(state, eq(person.stateId, state.id))
      .where(
        and(
          eq(result.competitionId, competitionId),
          eq(result.eventId, mainEventId),
          inArray(result.roundTypeId, ["f", "c"]),
          or(gt(result.best, 0), gt(result.average, 0)),
        ),
      )
      .orderBy(result.globalPos, result.pos);

    const top3 = mainEventResults
      .sort(
        (a, b) =>
          (a.globalPos ?? a.position ?? 999) -
          (b.globalPos ?? b.position ?? 999),
      )
      .slice(0, 3);

    return {
      hasResults,
      competitorCount,
      mainEventResults: top3.map((row, index) => ({
        ...row,
        position: index + 1,
        globalPos: row.globalPos ?? index + 1,
        isDual: row.isDual ?? false,
        solves: [],
      })),
    };
  });
}
