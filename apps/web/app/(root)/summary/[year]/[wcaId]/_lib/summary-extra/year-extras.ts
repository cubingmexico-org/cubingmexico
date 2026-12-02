import "server-only";

import { db } from "@workspace/db";
import { competition, result, state } from "@workspace/db/schema";
import { inOfficialEvents } from "@/lib/official-events";
import { countNemesesAsOf } from "@/app/(root)/persons/_lib/nemesis-queries";
import { and, desc, eq, gt, gte, inArray, lt, sql } from "drizzle-orm";
import type { YearFirsts, YearMapLocation, YearNemesis } from "./types";

export async function computeYearNemesis(
  wcaId: string,
  yearStart: Date,
  yearEnd: Date,
): Promise<YearNemesis> {
  const beforeAsOf = new Date(yearStart.getTime() - 1);
  // End of year: last moment before next year (asOf is inclusive on start_date).
  const afterAsOf = new Date(yearEnd.getTime() - 1);

  const [before, after] = await Promise.all([
    countNemesesAsOf(wcaId, beforeAsOf),
    countNemesesAsOf(wcaId, afterAsOf),
  ]);

  return {
    before: before.slotCount > 0 ? before.nemesisCount : null,
    after: after.slotCount > 0 ? after.nemesisCount : null,
    slotCountBefore: before.slotCount,
    slotCountAfter: after.slotCount,
  };
}

export async function computeYearFirsts(
  wcaId: string,
  year: number,
  yearStart: Date,
  yearEnd: Date,
): Promise<YearFirsts> {
  const isOfficialResult = inOfficialEvents(result.eventId);

  const [[debutRow], [firstPodiumRow], [yearPodiumRow]] = await Promise.all([
    db
      .select({
        firstYear: sql<number>`EXTRACT(YEAR FROM MIN(${competition.startDate}) AT TIME ZONE 'UTC')::int`,
      })
      .from(result)
      .innerJoin(competition, eq(result.competitionId, competition.id))
      .where(eq(result.personId, wcaId)),
    db
      .select({
        firstPodiumYear: sql<number>`EXTRACT(YEAR FROM MIN(${competition.startDate}) AT TIME ZONE 'UTC')::int`,
      })
      .from(result)
      .innerJoin(competition, eq(result.competitionId, competition.id))
      .where(
        and(
          eq(result.personId, wcaId),
          isOfficialResult,
          inArray(result.roundTypeId, ["f", "c"]),
          inArray(result.pos, [1, 2, 3]),
          gt(result.best, 0),
        ),
      ),
    db
      .select({
        competitionId: competition.id,
      })
      .from(result)
      .innerJoin(competition, eq(result.competitionId, competition.id))
      .where(
        and(
          eq(result.personId, wcaId),
          isOfficialResult,
          gte(competition.startDate, yearStart),
          lt(competition.startDate, yearEnd),
          inArray(result.roundTypeId, ["f", "c"]),
          inArray(result.pos, [1, 2, 3]),
          gt(result.best, 0),
        ),
      )
      .limit(1),
  ]);

  const debutYear =
    debutRow?.firstYear != null ? Number(debutRow.firstYear) : null;
  const firstPodiumYear =
    firstPodiumRow?.firstPodiumYear != null
      ? Number(firstPodiumRow.firstPodiumYear)
      : null;

  return {
    isDebutYear: debutYear === year,
    isFirstPodiumYear:
      firstPodiumYear === year && yearPodiumRow?.competitionId != null,
  };
}

export async function computeYearMapLocations(
  wcaId: string,
  yearStart: Date,
  yearEnd: Date,
): Promise<YearMapLocation[]> {
  const rows = await db
    .select({
      id: competition.id,
      name: competition.name,
      stateId: competition.stateId,
      stateName: state.name,
      latitude: competition.latitudeMicrodegrees,
      longitude: competition.longitudeMicrodegrees,
    })
    .from(result)
    .innerJoin(competition, eq(result.competitionId, competition.id))
    .leftJoin(state, eq(competition.stateId, state.id))
    .where(
      and(
        eq(result.personId, wcaId),
        gte(competition.startDate, yearStart),
        lt(competition.startDate, yearEnd),
      ),
    )
    .groupBy(
      competition.id,
      competition.name,
      competition.stateId,
      state.name,
      competition.latitudeMicrodegrees,
      competition.longitudeMicrodegrees,
    )
    .orderBy(desc(competition.startDate));

  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    stateId: row.stateId,
    stateName: row.stateName,
    latitude: row.latitude,
    longitude: row.longitude,
  }));
}
