import "server-only";

import { db } from "@workspace/db";
import { competition, result } from "@workspace/db/schema";
import { and, eq, inArray, lt, ne } from "drizzle-orm";

/** WCA IDs from `wcaIds` with results in competitions that started before `before`. */
export async function wcaIdsWithPriorResults(
  competitionId: string,
  before: Date,
  wcaIds: readonly string[],
): Promise<Set<string>> {
  if (wcaIds.length === 0) return new Set();
  const rows = await db
    .selectDistinct({ personId: result.personId })
    .from(result)
    .innerJoin(competition, eq(result.competitionId, competition.id))
    .where(
      and(
        inArray(result.personId, [...wcaIds]),
        ne(result.competitionId, competitionId),
        lt(competition.startDate, before),
      ),
    );
  return new Set(rows.map((row) => row.personId));
}
