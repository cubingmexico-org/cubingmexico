import { getSessionUserId } from "@/lib/team-auth";
import { isSuperadmin } from "@/lib/superadmin";
import { getEditableGoalYear } from "./summary-year";
import { isSummaryYearPublished } from "./summary-year-complete";

/**
 * Server-only: the goal year the signed-in person can edit right now, or null.
 * Superadmins can edit next year's goals before the public unlock.
 *
 * Reads session (request data) before `new Date()` so Next.js prerender allows
 * current-time access — see next-prerender-current-time.
 */
export async function getSessionEditableGoalYear(
  now?: Date,
): Promise<number | null> {
  const wcaId = await getSessionUserId();
  const current = now ?? new Date();
  const currentYearUnlocked = await isSummaryYearPublished(
    current.getUTCFullYear(),
    current,
  );
  return getEditableGoalYear(current, isSuperadmin(wcaId), currentYearUnlocked);
}

/** Server-only: whether the signed-in person can create or edit goals for `year`. */
export async function canEditGoals(year: number, now?: Date): Promise<boolean> {
  return (await getSessionEditableGoalYear(now)) === year;
}
