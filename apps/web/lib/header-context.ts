"use server";

import { getCurrentUserTeam } from "@/db/queries";
import { getPersonGroups } from "@/app/(root)/groups/_lib/queries";
import { getSessionUserId } from "@/lib/team-auth";
import { isSuperadmin } from "@/lib/superadmin";
import { getDefaultSummaryYear } from "@/app/(root)/summary/_lib/summary-year";
import { isSummaryYearPublished } from "@/app/(root)/summary/_lib/summary-year-complete";

export type HeaderGroupSummaryLink = { id: string; name: string };

export type HeaderContext = {
  team: { id: string; name: string } | null;
  communities: HeaderGroupSummaryLink[];
  sponsors: HeaderGroupSummaryLink[];
  isSuperadmin: boolean;
  summaryYear: number;
};

/** The signed-in person's team, communities, sponsors, and summary year. */
export async function getHeaderContextAction(): Promise<HeaderContext | null> {
  const wcaId = await getSessionUserId();
  if (!wcaId) {
    return null;
  }
  const now = new Date();
  const currentYear = now.getUTCFullYear();
  const [team, groups, currentYearUnlocked] = await Promise.all([
    getCurrentUserTeam({ userId: wcaId }),
    getPersonGroups(wcaId),
    isSummaryYearPublished(currentYear, now),
  ]);
  const communities = groups
    .filter((g) => g.kind === "community")
    .map((g) => ({ id: g.id, name: g.name }));
  const sponsors = groups
    .filter((g) => g.kind === "sponsor")
    .map((g) => ({ id: g.id, name: g.name }));
  return {
    team: team ?? null,
    communities,
    sponsors,
    isSuperadmin: isSuperadmin(wcaId),
    summaryYear: getDefaultSummaryYear(now, currentYearUnlocked),
  };
}
