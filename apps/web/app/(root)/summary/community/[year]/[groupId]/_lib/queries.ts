import "server-only";

import { db } from "@workspace/db";
import { group, type GroupKind } from "@workspace/db/schema";
import { computeCommunityYearAchievements } from "@/lib/achievements";
import { and, eq } from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";
import { isSummaryYearPublished } from "../../../../_lib/summary-year-complete";
import { assembleCommunityAnnualSummary } from "./assemble";
import { buildCommunitySummaryContext } from "./sections/context";
import { queryPersonalRecordsSection } from "./sections/personal-records";
import {
  flattenRegionalRecords,
  queryPodiumsRecordsSection,
} from "./sections/podiums-records";
import { queryRosterDebuts } from "./sections/roster";
import { querySeasonSection } from "./sections/season";
import { queryTravelSection } from "./sections/travel";
import type { CommunityAnnualSummary } from "./types";
import {
  getAvailableCommunitySummaryYears,
  getCommunitySummaryYears,
  yearBounds,
} from "./years";

export type {
  CommunityAnnualSummary,
  CommunitySummaryCompetitorCount,
  CommunitySummaryPerson,
} from "./types";

async function getGroupAnnualSummaryCached(
  groupId: string,
  year: number,
  kind: GroupKind,
): Promise<CommunityAnnualSummary | null> {
  "use cache";
  cacheLife("days");
  cacheTag(`group-summary-v3-${kind}-${year}-${groupId}`);

  const [groupRow] = await db
    .select({
      id: group.id,
      name: group.name,
      image: group.image,
      regionLabel: group.regionLabel,
      kind: group.kind,
      isActive: group.isActive,
    })
    .from(group)
    .where(and(eq(group.id, groupId), eq(group.kind, kind)))
    .limit(1);

  if (!groupRow || !groupRow.isActive) {
    return null;
  }

  const activityYears = await getCommunitySummaryYears(groupId);
  if (!activityYears.includes(year)) {
    return null;
  }

  const ctx = buildCommunitySummaryContext({
    groupId,
    year,
    yearRange: yearBounds(year),
  });

  const [
    season,
    travel,
    podiumsRecords,
    debuts,
    personalRecords,
    achievements,
  ] = await Promise.all([
    querySeasonSection(ctx),
    queryTravelSection(ctx),
    queryPodiumsRecordsSection(ctx),
    queryRosterDebuts(ctx),
    queryPersonalRecordsSection(ctx),
    kind === "community"
      ? computeCommunityYearAchievements(groupId, year)
      : Promise.resolve([]),
  ]);

  return assembleCommunityAnnualSummary({
    group: {
      id: groupRow.id,
      name: groupRow.name,
      image: groupRow.image,
      regionLabel: groupRow.regionLabel,
      kind: groupRow.kind,
    },
    year,
    rows: { season, travel, podiumsRecords, debuts, personalRecords },
    regionalRecords: flattenRegionalRecords(podiumsRecords[6]),
    achievements,
  });
}

export async function getGroupAnnualSummary(
  groupId: string,
  year: number,
  kind: GroupKind,
): Promise<CommunityAnnualSummary | null> {
  if (!(await isSummaryYearPublished(year))) {
    return null;
  }

  const summary = await getGroupAnnualSummaryCached(groupId, year, kind);
  if (!summary) {
    return null;
  }

  const availableYears = await getAvailableCommunitySummaryYears(groupId);
  return { ...summary, availableYears };
}
