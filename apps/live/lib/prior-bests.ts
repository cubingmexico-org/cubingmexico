import "server-only";

import { db } from "@workspace/db";
import { competition, result } from "@workspace/db/schema";
import { and, eq, inArray, lt, ne, sql } from "drizzle-orm";
import type { PriorBests } from "./stats";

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
export async function getPriorBests(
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
