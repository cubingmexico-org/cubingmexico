/**
 * Pure helpers for summary / goals gating. Unlock itself is data-driven
 * (Mexican year results complete) — pass that flag from the server.
 */

/** Goals for a year stay editable until this UTC day of that year's January. */
export const GOALS_EDIT_DEADLINE_DAY = 10;

/** Default year for entry points (e.g. user dropdown). */
export function getDefaultSummaryYear(
  now: Date = new Date(),
  currentYearUnlocked = false,
): number {
  const currentYear = now.getUTCFullYear();
  return currentYearUnlocked ? currentYear : currentYear - 1;
}

/**
 * The year whose goals can be created or edited right now: next year once
 * this year's summaries unlock, the current year until Jan 10 UTC, and none
 * in between. `preview` (superadmins) opens next year's goals early.
 */
export function getEditableGoalYear(
  now: Date = new Date(),
  preview = false,
  currentYearUnlocked = false,
): number | null {
  const currentYear = now.getUTCFullYear();
  if (currentYearUnlocked) return currentYear + 1;
  if (now.getUTCMonth() === 0 && now.getUTCDate() <= GOALS_EDIT_DEADLINE_DAY) {
    return currentYear;
  }
  return preview ? currentYear + 1 : null;
}

/** True once the goal year is over, so its goals have a final outcome. */
export function isGoalYearClosed(
  year: number,
  now: Date = new Date(),
): boolean {
  return now.getUTCFullYear() > year;
}

/**
 * Custom goals can be marked done during their year and through the next
 * January, so goals finished in late December can still be checked off.
 */
export function canCompleteGoalYear(
  year: number,
  now: Date = new Date(),
  currentYearUnlocked = false,
): boolean {
  const currentYear = now.getUTCFullYear();
  if (year === currentYear) return true;
  return (
    year === currentYear - 1 &&
    getEditableGoalYear(now, false, currentYearUnlocked) === currentYear
  );
}

/** The first year people can set goals for; the feature opens with the previous year's summaries. */
export const GOALS_FIRST_YEAR = 2027;

/**
 * Client-safe: goals open to everyone once GOALS_FIRST_YEAR - 1 summaries
 * unlock, then stay available; superadmins see them early.
 * Pass whether year GOALS_FIRST_YEAR - 1 is unlocked (or ignore after that calendar year).
 */
export function canShowGoalsLinks(
  isSuperadmin: boolean,
  goalsFirstSummaryYearUnlocked: boolean,
  now: Date = new Date(),
): boolean {
  return (
    isSuperadmin ||
    now.getUTCFullYear() > GOALS_FIRST_YEAR - 1 ||
    goalsFirstSummaryYearUnlocked
  );
}

/** Client-safe: public unlock or early superadmin preview. */
export function canShowAnnualSummaryLinks(
  isSuperadmin: boolean,
  publiclyUnlocked: boolean,
): boolean {
  return publiclyUnlocked || isSuperadmin;
}
