import "server-only";

import { db } from "@workspace/db";
import { event, goal } from "@workspace/db/schema";
import { desc, eq } from "drizzle-orm";
import { isGoalEvent } from "@/lib/official-events";

/** Events goals can target, in event rank order. */
export async function getGoalEvents() {
  return db
    .select({ id: event.id, name: event.name })
    .from(event)
    .where(isGoalEvent)
    .orderBy(event.rank);
}

/** Years the person has set goals for, newest first. */
export async function getPersonGoalYears(wcaId: string): Promise<number[]> {
  const rows = await db
    .selectDistinct({ year: goal.year })
    .from(goal)
    .where(eq(goal.personId, wcaId))
    .orderBy(desc(goal.year));
  return rows.map((row) => row.year);
}
