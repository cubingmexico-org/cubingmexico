import "server-only";

import { db } from "@workspace/db";
import { competition, person, result } from "@workspace/db/schema";
import { inOfficialEvents } from "@/lib/official-events";
import { roundRank } from "@/lib/utils";
import { and, asc, desc, eq, lt, sql } from "drizzle-orm";
import {
  communityMemberPredicate,
  type CommunitySummaryContext,
} from "./context";
import { yearBounds } from "../years";

function isBetterResult(value: number, previousBest: number): boolean {
  return previousBest === 0 || value < previousBest;
}

/**
 * Replays each visible member's official history to count PR breaks
 * (strict improvements) within the summary year.
 */
export async function queryPersonalRecordsSection({
  groupId,
  year,
}: CommunitySummaryContext): Promise<{
  total: number;
  single: number;
  average: number;
}> {
  const { start: yearStart, end: yearEnd } = yearBounds(year);

  const historyRows = await db
    .select({
      personId: result.personId,
      eventId: result.eventId,
      competitionStartDate: competition.startDate,
      roundTypeId: result.roundTypeId,
      position: result.pos,
      best: result.best,
      average: result.average,
    })
    .from(result)
    .innerJoin(competition, eq(result.competitionId, competition.id))
    .innerJoin(person, eq(result.personId, person.wcaId))
    .where(
      and(
        communityMemberPredicate(groupId),
        inOfficialEvents(result.eventId),
        lt(competition.startDate, yearEnd),
      ),
    )
    .orderBy(
      asc(result.personId),
      asc(competition.startDate),
      desc(sql`CASE
        WHEN ${result.roundTypeId} IN ('f', 'c') THEN 0
        WHEN ${result.roundTypeId} IN ('2', 'e') THEN 1
        WHEN ${result.roundTypeId} IN ('1', 'd') THEN 2
        ELSE 3
      END`),
      asc(result.pos),
      asc(result.best),
    );

  const yearStartMs = yearStart.getTime();
  const yearEndMs = yearEnd.getTime();

  // personId -> eventId -> { bestSingle, bestAverage }
  const bestByPersonEvent = new Map<
    string,
    Map<string, { s: number; a: number }>
  >();

  let single = 0;
  let average = 0;

  const chronological = historyRows.slice().sort((a, b) => {
    if (a.personId !== b.personId) {
      return a.personId < b.personId ? -1 : 1;
    }

    const dateDelta =
      new Date(a.competitionStartDate).getTime() -
      new Date(b.competitionStartDate).getTime();
    if (dateDelta !== 0) return dateDelta;

    const roundDelta = roundRank(b.roundTypeId) - roundRank(a.roundTypeId);
    if (roundDelta !== 0) return roundDelta;

    return (a.position ?? 999) - (b.position ?? 999) || a.best - b.best;
  });

  for (const row of chronological) {
    let byEvent = bestByPersonEvent.get(row.personId);
    if (!byEvent) {
      byEvent = new Map();
      bestByPersonEvent.set(row.personId, byEvent);
    }

    let state = byEvent.get(row.eventId);
    if (!state) {
      state = { s: 0, a: 0 };
      byEvent.set(row.eventId, state);
    }

    const startMs = new Date(row.competitionStartDate).getTime();
    const inYear = startMs >= yearStartMs && startMs < yearEndMs;

    if (row.best > 0 && isBetterResult(row.best, state.s)) {
      if (inYear) single += 1;
      state.s = row.best;
    }

    if (row.average > 0 && isBetterResult(row.average, state.a)) {
      if (inYear) average += 1;
      state.a = row.average;
    }
  }

  return {
    total: single + average,
    single,
    average,
  };
}
