import { getSessionUserId } from "@/lib/team-auth";
import { isSuperadmin } from "@/lib/superadmin";
import {
  canShowGoalsLinks,
  getEditableGoalYear,
  GOALS_FIRST_YEAR,
} from "./summary-year";
import {
  isAnnualSummaryPubliclyUnlocked,
  isSummaryYearPublished,
} from "./summary-year-complete";

/**
 * Server-only gate for annual summary pages/links.
 * Public once current-year Mexican results are complete; until then, superadmins only.
 *
 * Reads session (request data) before `new Date()` so Next.js prerender allows
 * current-time access — see next-prerender-current-time.
 */
export async function canAccessAnnualSummary(now?: Date): Promise<boolean> {
  const wcaId = await getSessionUserId();
  const current = now ?? new Date();
  if (await isAnnualSummaryPubliclyUnlocked(current)) {
    return true;
  }
  return isSuperadmin(wcaId);
}

/** Server-only gate for the goals page and goal sections (see `canShowGoalsLinks`). */
export async function canAccessGoals(now?: Date): Promise<boolean> {
  const wcaId = await getSessionUserId();
  const current = now ?? new Date();
  const goalsFirstSummaryYearUnlocked = await isSummaryYearPublished(
    GOALS_FIRST_YEAR - 1,
    current,
  );
  return canShowGoalsLinks(
    isSuperadmin(wcaId),
    goalsFirstSummaryYearUnlocked,
    current,
  );
}

/**
 * Server-only: the goal year the signed-in person can edit right now, or null.
 * Superadmins can edit next year's goals before the public unlock.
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
