import "server-only";

import { db } from "@workspace/db";
import {
  competition,
  competitionDelegate,
  competitionOrganizer,
  delegate,
  organizer,
  person,
  result,
} from "@workspace/db/schema";
import { inOfficialEvents, officialEventIdsSql } from "@/lib/official-events";
import { mergedPodiumRowsSql } from "@/lib/medals";
import { getTier } from "@/lib/utils";
import type { Tier } from "@/types";
import { and, asc, desc, eq, gte, lt, sql } from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";
import {
  getCompetedSummaryYears,
  yearBounds,
} from "@/app/(root)/summary/[year]/[wcaId]/_lib/queries/years";
import {
  getMembershipAsOf,
  getMollerzEventIds,
} from "@/app/(root)/summary/[year]/[wcaId]/_lib/summary-extra/ranks";
import { dayBefore } from "@/app/(root)/summary/[year]/[wcaId]/_lib/summary-extra/utils";
import {
  DELEGATE_ACHIEVEMENT_ID,
  HIATUS_MIN_YEARS,
  PERSON_FIRST_IDS,
  RETURN_ACHIEVEMENT_ID,
  delegateAchievementLabel,
  mollerzTierId,
  mollerzTierLabel,
  organizedMilestoneId,
  organizedMilestoneLabel,
  podiumMilestoneId,
  podiumMilestoneLabel,
  prMilestoneId,
  prMilestoneLabel,
  recordMilestoneId,
  recordMilestoneLabel,
  returnFromHiatusLabel,
} from "./catalog";
import type { AchievementUnlock } from "./types";
import {
  filterUnlocksByYear,
  sortUnlocks,
  toIsoDate,
  unlockMilestonesFromDates,
} from "./unlocks";

const TIER_ORDER: Tier[] = [
  "Bronce",
  "Plata",
  "Oro",
  "Platino",
  "Ópalo",
  "Diamante",
];

function isPrImprovement(
  eventId: string,
  value: number,
  records: Record<string, number>,
): boolean {
  if (value <= 0) return false;
  const prev = records[eventId];
  if (prev === undefined) return true;
  return value <= prev;
}

async function fetchPodiumDates(wcaId: string): Promise<string[]> {
  const rows = (await db.execute(sql`
    SELECT c.start_date AS "startDate"
    FROM (
      ${mergedPodiumRowsSql(sql`r.person_id = ${wcaId}`)}
    ) ranked
    INNER JOIN competitions c ON c.id = ranked.competition_id
    WHERE ranked.rn = 1
    ORDER BY c.start_date ASC, ranked.id ASC
  `)) as unknown as Array<{ startDate: Date | string }>;

  return rows
    .map((r) => toIsoDate(r.startDate))
    .filter((d): d is string => d != null);
}

/**
 * First date the person won a competition's WCA main event
 * (`competitions.main_event_id`, synced from the developer dump).
 */
async function fetchFirstMainEventWinDate(
  wcaId: string,
): Promise<string | null> {
  const rows = (await db.execute(sql`
    SELECT c.start_date AS "startDate"
    FROM (
      ${mergedPodiumRowsSql(sql`
        r.person_id = ${wcaId}
        AND r.global_pos = 1
      `)}
    ) ranked
    INNER JOIN competitions c ON c.id = ranked.competition_id
    WHERE ranked.rn = 1
      AND c.main_event_id IS NOT NULL
      AND ranked.event_id = c.main_event_id
    ORDER BY c.start_date ASC, ranked.id ASC
    LIMIT 1
  `)) as unknown as Array<{ startDate: Date | string }>;

  return toIsoDate(rows[0]?.startDate) ?? null;
}

async function fetchRecordTaggedDates(wcaId: string): Promise<{
  all: string[];
  firstNr: string | null;
  firstSr: string | null;
}> {
  const rows = await db
    .select({
      startDate: competition.startDate,
      regionalSingleRecord: result.regionalSingleRecord,
      regionalAverageRecord: result.regionalAverageRecord,
      stateSingleRecord: result.stateSingleRecord,
      stateAverageRecord: result.stateAverageRecord,
    })
    .from(result)
    .innerJoin(competition, eq(result.competitionId, competition.id))
    .where(
      and(
        eq(result.personId, wcaId),
        inOfficialEvents(result.eventId),
        sql`(
          ${result.regionalSingleRecord} IN ('WR', 'NAR', 'NR')
          OR ${result.regionalAverageRecord} IN ('WR', 'NAR', 'NR')
          OR ${result.stateSingleRecord} = 'SR'
          OR ${result.stateAverageRecord} = 'SR'
        )`,
      ),
    )
    .orderBy(asc(competition.startDate), asc(result.id));

  const all: string[] = [];
  let firstNr: string | null = null;
  let firstSr: string | null = null;

  for (const row of rows) {
    const date = toIsoDate(row.startDate);
    if (!date) continue;

    const tags: string[] = [];
    if (
      row.regionalSingleRecord === "WR" ||
      row.regionalSingleRecord === "NAR" ||
      row.regionalSingleRecord === "NR"
    ) {
      tags.push(row.regionalSingleRecord);
      if (row.regionalSingleRecord === "NR" && !firstNr) firstNr = date;
    }
    if (
      row.regionalAverageRecord === "WR" ||
      row.regionalAverageRecord === "NAR" ||
      row.regionalAverageRecord === "NR"
    ) {
      tags.push(row.regionalAverageRecord);
      if (row.regionalAverageRecord === "NR" && !firstNr) firstNr = date;
    }
    if (row.stateSingleRecord === "SR") {
      tags.push("SR");
      if (!firstSr) firstSr = date;
    }
    if (row.stateAverageRecord === "SR") {
      tags.push("SR");
      if (!firstSr) firstSr = date;
    }

    for (let i = 0; i < tags.length; i++) {
      all.push(date);
    }
  }

  return { all, firstNr, firstSr };
}

async function fetchPrDates(wcaId: string): Promise<string[]> {
  const rows = await db
    .select({
      competitionId: result.competitionId,
      startDate: competition.startDate,
      eventId: result.eventId,
      best: result.best,
      average: result.average,
    })
    .from(result)
    .innerJoin(competition, eq(result.competitionId, competition.id))
    .where(and(eq(result.personId, wcaId), inOfficialEvents(result.eventId)))
    .orderBy(
      asc(competition.startDate),
      asc(result.competitionId),
      asc(result.id),
    );

  const bestSingles: Record<string, number> = {};
  const bestAverages: Record<string, number> = {};
  const dates: string[] = [];

  for (const row of rows) {
    const date = toIsoDate(row.startDate);
    if (!date) continue;

    if (isPrImprovement(row.eventId, row.best, bestSingles)) {
      bestSingles[row.eventId] = row.best;
      dates.push(date);
    }
    if (isPrImprovement(row.eventId, row.average, bestAverages)) {
      bestAverages[row.eventId] = row.average;
      dates.push(date);
    }
  }

  return dates;
}

async function fetchOrganizedDates(wcaId: string): Promise<string[]> {
  const rows = await db
    .selectDistinct({
      startDate: competition.startDate,
      competitionId: competition.id,
    })
    .from(organizer)
    .innerJoin(
      competitionOrganizer,
      eq(competitionOrganizer.organizerId, organizer.id),
    )
    .innerJoin(
      competition,
      eq(competitionOrganizer.competitionId, competition.id),
    )
    .where(eq(organizer.personId, wcaId))
    .orderBy(asc(competition.startDate));

  return rows
    .map((r) => toIsoDate(r.startDate))
    .filter((d): d is string => d != null);
}

async function fetchDebutDate(wcaId: string): Promise<string | null> {
  const [row] = await db
    .select({ startDate: sql<string>`MIN(${competition.startDate})` })
    .from(result)
    .innerJoin(competition, eq(result.competitionId, competition.id))
    .where(eq(result.personId, wcaId));
  return toIsoDate(row?.startDate ?? null);
}

async function fetchDelegateUnlock(
  wcaId: string,
  gender: string | null,
): Promise<AchievementUnlock | null> {
  const [active] = await db
    .select({ id: delegate.id, status: delegate.status })
    .from(delegate)
    .where(and(eq(delegate.personId, wcaId), eq(delegate.status, "active")))
    .limit(1);

  if (!active) return null;

  const [firstStaffed] = await db
    .select({ startDate: competition.startDate })
    .from(competitionDelegate)
    .innerJoin(delegate, eq(competitionDelegate.delegateId, delegate.id))
    .innerJoin(
      competition,
      eq(competitionDelegate.competitionId, competition.id),
    )
    .where(eq(delegate.personId, wcaId))
    .orderBy(asc(competition.startDate))
    .limit(1);

  return {
    id: DELEGATE_ACHIEVEMENT_ID,
    category: "role",
    label: delegateAchievementLabel(gender),
    unlockedAt: toIsoDate(firstStaffed?.startDate ?? null),
  };
}

/** Distinct start dates (ascending) of competitions the person competed in during `year`. */
async function getCompetitionDatesInYear(
  wcaId: string,
  year: number,
): Promise<Date[]> {
  const { start, end } = yearBounds(year);
  const rows = await db
    .selectDistinct({ startDate: competition.startDate })
    .from(result)
    .innerJoin(competition, eq(result.competitionId, competition.id))
    .where(
      and(
        eq(result.personId, wcaId),
        gte(competition.startDate, start),
        lt(competition.startDate, end),
      ),
    )
    .orderBy(asc(competition.startDate));
  return rows.map((r) => new Date(r.startDate));
}

async function fetchMollerzUnlocks(
  wcaId: string,
): Promise<AchievementUnlock[]> {
  const eventIds = await getMollerzEventIds();
  if (eventIds.length === 0) return [];

  const years = await getCompetedSummaryYears(wcaId);
  if (years.length === 0) return [];

  const chronological = [...years].sort((a, b) => a - b);
  const unlocks: AchievementUnlock[] = [];
  let highestReached = -1;

  for (const year of chronological) {
    const { end: yearEnd } = yearBounds(year);
    const conditions = await getMembershipAsOf(
      wcaId,
      eventIds,
      dayBefore(yearEnd),
    );
    const tier = getTier(conditions);
    if (!tier) continue;

    const tierIdx = TIER_ORDER.indexOf(tier);
    if (tierIdx < 0) continue;

    if (tierIdx > highestReached) {
      const compDates = await getCompetitionDatesInYear(wcaId, year);
      const tierIdxCache = new Map<number, number>();
      const tierIdxAsOf = async (date: Date): Promise<number> => {
        const key = date.getTime();
        const cached = tierIdxCache.get(key);
        if (cached !== undefined) return cached;
        const asOfTier = getTier(
          await getMembershipAsOf(wcaId, eventIds, date),
        );
        const idx = asOfTier ? TIER_ORDER.indexOf(asOfTier) : -1;
        tierIdxCache.set(key, idx);
        return idx;
      };

      for (let i = highestReached + 1; i <= tierIdx; i++) {
        const t = TIER_ORDER[i]!;
        // Earliest competition date in the year where the tier was reached
        // (membership is monotonic in time, so binary search).
        let lo = 0;
        let hi = compDates.length - 1;
        let found: Date | null = null;
        while (lo <= hi) {
          const mid = (lo + hi) >> 1;
          if ((await tierIdxAsOf(compDates[mid]!)) >= i) {
            found = compDates[mid]!;
            hi = mid - 1;
          } else {
            lo = mid + 1;
          }
        }
        unlocks.push({
          id: mollerzTierId(t),
          category: "role",
          label: mollerzTierLabel(t),
          unlockedAt: found ? toIsoDate(found) : `${year}-12-31`,
        });
      }
    }
    highestReached = Math.max(highestReached, tierIdx);
    if (highestReached >= TIER_ORDER.length - 1) break;
  }

  return unlocks;
}

/**
 * Return-from-hiatus is rewind-only: competed in `year` after ≥3 calendar years away.
 */
export async function computeReturnFromHiatus(
  wcaId: string,
  year: number,
): Promise<AchievementUnlock | null> {
  const { start: yearStart, end: yearEnd } = yearBounds(year);

  const [[yearFirst], [prevLast]] = await Promise.all([
    db
      .select({ startDate: competition.startDate })
      .from(result)
      .innerJoin(competition, eq(result.competitionId, competition.id))
      .where(
        and(
          eq(result.personId, wcaId),
          gte(competition.startDate, yearStart),
          lt(competition.startDate, yearEnd),
        ),
      )
      .orderBy(asc(competition.startDate))
      .limit(1),
    db
      .select({ startDate: competition.startDate })
      .from(result)
      .innerJoin(competition, eq(result.competitionId, competition.id))
      .where(
        and(eq(result.personId, wcaId), lt(competition.startDate, yearStart)),
      )
      .orderBy(desc(competition.startDate))
      .limit(1),
  ]);

  if (!yearFirst?.startDate || !prevLast?.startDate) return null;

  const returnDate = toIsoDate(yearFirst.startDate);
  const prevDate = toIsoDate(prevLast.startDate);
  if (!returnDate || !prevDate) return null;

  const returnYear = Number(returnDate.slice(0, 4));
  const prevYear = Number(prevDate.slice(0, 4));
  const yearsAway = returnYear - prevYear;
  if (yearsAway < HIATUS_MIN_YEARS) return null;

  return {
    id: RETURN_ACHIEVEMENT_ID,
    category: "return",
    label: returnFromHiatusLabel(yearsAway),
    unlockedAt: returnDate,
    meta: { yearsAway },
  };
}

export async function computePersonAchievements(
  wcaId: string,
): Promise<AchievementUnlock[]> {
  "use cache";
  cacheLife("days");
  cacheTag(`person-achievements-${wcaId}`);

  const [personRow] = await db
    .select({ gender: person.gender })
    .from(person)
    .where(eq(person.wcaId, wcaId))
    .limit(1);

  if (!personRow) return [];

  const gender = personRow.gender;

  const [
    debutDate,
    podiumDates,
    firstWinDate,
    recordInfo,
    prDates,
    organizedDates,
    delegateUnlock,
    mollerzUnlocks,
  ] = await Promise.all([
    fetchDebutDate(wcaId),
    fetchPodiumDates(wcaId),
    fetchFirstMainEventWinDate(wcaId),
    fetchRecordTaggedDates(wcaId),
    fetchPrDates(wcaId),
    fetchOrganizedDates(wcaId),
    fetchDelegateUnlock(wcaId, gender),
    fetchMollerzUnlocks(wcaId),
  ]);

  const unlocks: AchievementUnlock[] = [];

  if (debutDate) {
    unlocks.push({
      id: PERSON_FIRST_IDS.debut,
      category: "first",
      label: "Debut WCA",
      unlockedAt: debutDate,
    });
  }

  if (podiumDates[0]) {
    unlocks.push({
      id: PERSON_FIRST_IDS.firstPodium,
      category: "first",
      label: "Primer podio",
      unlockedAt: podiumDates[0],
    });
  }

  if (firstWinDate) {
    unlocks.push({
      id: PERSON_FIRST_IDS.firstWin,
      category: "first",
      label: "Primera victoria",
      unlockedAt: firstWinDate,
    });
  }

  if (recordInfo.firstNr) {
    unlocks.push({
      id: PERSON_FIRST_IDS.firstNr,
      category: "first",
      label: "Primer récord nacional",
      unlockedAt: recordInfo.firstNr,
    });
  }

  if (recordInfo.firstSr) {
    unlocks.push({
      id: PERSON_FIRST_IDS.firstSr,
      category: "first",
      label: "Primer récord estatal",
      unlockedAt: recordInfo.firstSr,
    });
  }

  unlocks.push(
    ...unlockMilestonesFromDates({
      datesAsc: podiumDates,
      idFor: podiumMilestoneId,
      labelFor: podiumMilestoneLabel,
      // Covered by first_podium
      skipThresholds: new Set([1]),
    }),
    ...unlockMilestonesFromDates({
      datesAsc: recordInfo.all,
      idFor: recordMilestoneId,
      labelFor: recordMilestoneLabel,
    }),
    ...unlockMilestonesFromDates({
      datesAsc: prDates,
      idFor: prMilestoneId,
      labelFor: prMilestoneLabel,
    }),
    ...unlockMilestonesFromDates({
      datesAsc: organizedDates,
      idFor: organizedMilestoneId,
      labelFor: (n) => organizedMilestoneLabel(n, gender),
    }),
  );

  if (delegateUnlock) unlocks.push(delegateUnlock);
  unlocks.push(...mollerzUnlocks);

  return sortUnlocks(unlocks);
}

export async function computePersonYearAchievements(
  wcaId: string,
  year: number,
): Promise<AchievementUnlock[]> {
  const [all, returned] = await Promise.all([
    computePersonAchievements(wcaId),
    computeReturnFromHiatus(wcaId, year),
  ]);

  const yearUnlocks = filterUnlocksByYear(all, year);
  if (returned) yearUnlocks.push(returned);
  return sortUnlocks(yearUnlocks);
}

/** Cheap check: any current national record (single or average). */
export async function personHoldsAnyCurrentNr(wcaId: string): Promise<boolean> {
  "use cache";
  cacheLife("days");
  cacheTag(`person-nr-holder-${wcaId}`);

  const [single] = (await db.execute(sql`
    SELECT 1 AS ok
    FROM ranks_single
    WHERE person_id = ${wcaId}
      AND country_rank = 1
      AND event_id IN ${officialEventIdsSql}
    LIMIT 1
  `)) as unknown as Array<{ ok: number }>;

  if (single) return true;

  const [average] = (await db.execute(sql`
    SELECT 1 AS ok
    FROM ranks_average
    WHERE person_id = ${wcaId}
      AND country_rank = 1
      AND event_id IN ${officialEventIdsSql}
    LIMIT 1
  `)) as unknown as Array<{ ok: number }>;

  return Boolean(average);
}
