import "server-only";

import { getSessionUserId } from "@/lib/team-auth";
import { goalAsOfDay, getGoalViews } from "@/lib/goals/evaluate";
import { canAccessGoals } from "../../../_lib/summary-access";

export async function getShareGoalsForPerson(
  wcaId: string,
  year: number,
): Promise<{ achieved: number; total: number } | null> {
  if (!(await canAccessGoals())) return null;

  const viewerId = await getSessionUserId();
  const isOwner = viewerId === wcaId;
  const allGoals = await getGoalViews(
    wcaId,
    year,
    goalAsOfDay(year, new Date()),
  );
  const visible = isOwner ? allGoals : allGoals.filter((g) => g.isPublic);
  if (visible.length === 0) return null;

  return {
    achieved: visible.filter((g) => g.achieved).length,
    total: visible.length,
  };
}
