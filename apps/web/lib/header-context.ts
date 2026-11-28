"use server";

import { getCurrentUserTeam } from "@/db/queries";
import { getPersonGroups } from "@/app/(root)/groups/_lib/queries";
import { getSessionUserId } from "@/lib/team-auth";
import { isSuperadmin } from "@/lib/superadmin";
import {
  canShowAnnualSummaryLinks,
  canShowGoalsLinks,
  getDefaultSummaryYear,
  GOALS_FIRST_YEAR,
} from "@/app/(root)/summary/_lib/summary-year";
import { isSummaryYearPublished } from "@/app/(root)/summary/_lib/summary-year-complete";

export type HeaderGroupSummaryLink = { id: string; name: string };

export type HeaderContext = {
  team: { id: string; name: string } | null;
  communities: HeaderGroupSummaryLink[];
  sponsors: HeaderGroupSummaryLink[];
  isSuperadmin: boolean;
  summaryYear: number;
  showAnnualSummary: boolean;
  showGoals: boolean;
};

/** The signed-in person's team, communities, sponsors, and summary/goals flags. */
export async function getHeaderContextAction(): Promise<HeaderContext | null> {
  const wcaId = await getSessionUserId();
  if (!wcaId) {
    return null;
  }
  const now = new Date();
  const currentYear = now.getUTCFullYear();
  const [team, groups, currentYearUnlocked, goalsFirstSummaryYearUnlocked] =
    await Promise.all([
      getCurrentUserTeam({ userId: wcaId }),
      getPersonGroups(wcaId),
      isSummaryYearPublished(currentYear, now),
      isSummaryYearPublished(GOALS_FIRST_YEAR - 1, now),
    ]);
  const communities = groups
    .filter((g) => g.kind === "community")
    .map((g) => ({ id: g.id, name: g.name }));
  const sponsors = groups
    .filter((g) => g.kind === "sponsor")
    .map((g) => ({ id: g.id, name: g.name }));
  const superadmin = isSuperadmin(wcaId);
  return {
    team: team ?? null,
    communities,
    sponsors,
    isSuperadmin: superadmin,
    summaryYear: getDefaultSummaryYear(now, currentYearUnlocked),
    showAnnualSummary: canShowAnnualSummaryLinks(
      superadmin,
      currentYearUnlocked,
    ),
    showGoals: canShowGoalsLinks(
      superadmin,
      goalsFirstSummaryYearUnlocked,
      now,
    ),
  };
}
