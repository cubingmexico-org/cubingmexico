import "server-only";

import { db } from "@workspace/db";
import { goal } from "@workspace/db/schema";
import { and, desc, eq, sql } from "drizzle-orm";

/** Years with at least one public goal, newest first. Future years stay hidden until they start. */
export async function getPublicGoalYears(wcaId: string): Promise<number[]> {
  // SQL clock instead of `new Date()`: this runs inside the cached profile page.
  const rows = await db
    .selectDistinct({ year: goal.year })
    .from(goal)
    .where(
      and(
        eq(goal.personId, wcaId),
        eq(goal.isPublic, true),
        sql`${goal.year} <= EXTRACT(YEAR FROM NOW() AT TIME ZONE 'UTC')`,
      ),
    )
    .orderBy(desc(goal.year));
  return rows.map((row) => row.year);
}

export async function hasPublicGoals(wcaId: string): Promise<boolean> {
  const years = await getPublicGoalYears(wcaId);
  return years.length > 0;
}
