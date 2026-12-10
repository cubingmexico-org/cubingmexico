import "server-only";

import { db } from "@workspace/db";
import { competitionCheckIn } from "@workspace/db/schema";
import { eq } from "drizzle-orm";
import type { StoredCheckInStatus } from "./check-in";

/** Stored check-in statuses by WCA user id. Missing entries are pending. */
export async function getCheckInStatusMap(
  competitionId: string,
): Promise<Map<number, StoredCheckInStatus>> {
  const rows = await db
    .select({
      wcaUserId: competitionCheckIn.wcaUserId,
      status: competitionCheckIn.status,
    })
    .from(competitionCheckIn)
    .where(eq(competitionCheckIn.competitionId, competitionId));

  const map = new Map<number, StoredCheckInStatus>();
  for (const row of rows) {
    if (row.status === "present" || row.status === "absent") {
      map.set(row.wcaUserId, row.status);
    }
  }
  return map;
}
