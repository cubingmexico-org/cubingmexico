import "server-only";

import { db } from "@workspace/db";
import { competition, groupRecordMarker, result } from "@workspace/db/schema";
import { mergedPodiumRowsSql } from "@/lib/medals";
import { asc, eq, sql } from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";
import {
  communityPodiumMilestoneId,
  communityPodiumMilestoneLabel,
  communityRecordMilestoneId,
  communityRecordMilestoneLabel,
} from "./catalog";
import type { AchievementUnlock } from "./types";
import {
  filterUnlocksByYear,
  sortUnlocks,
  toIsoDate,
  unlockMilestonesFromDates,
} from "./unlocks";

async function fetchCommunityPodiumDates(groupId: string): Promise<string[]> {
  const rows = (await db.execute(sql`
    SELECT c.start_date AS "startDate"
    FROM (
      ${mergedPodiumRowsSql(sql`r.person_id IN (
        SELECT person_id FROM group_memberships
        WHERE group_id = ${groupId} AND hide_from_roster = false
      )`)}
    ) ranked
    INNER JOIN competitions c ON c.id = ranked.competition_id
    WHERE ranked.rn = 1
    ORDER BY c.start_date ASC, ranked.id ASC
  `)) as unknown as Array<{ startDate: Date | string }>;

  return rows
    .map((r) => toIsoDate(r.startDate))
    .filter((d): d is string => d != null);
}

async function fetchCommunityRecordDates(groupId: string): Promise<string[]> {
  const rows = await db
    .select({
      startDate: competition.startDate,
    })
    .from(groupRecordMarker)
    .innerJoin(result, eq(groupRecordMarker.resultId, result.id))
    .innerJoin(competition, eq(result.competitionId, competition.id))
    .where(eq(groupRecordMarker.groupId, groupId))
    .orderBy(asc(competition.startDate), asc(result.id));

  return rows
    .map((r) => toIsoDate(r.startDate))
    .filter((d): d is string => d != null);
}

export async function computeCommunityAchievements(
  groupId: string,
): Promise<AchievementUnlock[]> {
  "use cache";
  cacheLife("days");
  cacheTag(`community-achievements-${groupId}`);

  const [podiumDates, recordDates] = await Promise.all([
    fetchCommunityPodiumDates(groupId),
    fetchCommunityRecordDates(groupId),
  ]);

  const unlocks: AchievementUnlock[] = [
    ...unlockMilestonesFromDates({
      datesAsc: podiumDates,
      idFor: communityPodiumMilestoneId,
      labelFor: communityPodiumMilestoneLabel,
    }),
    ...unlockMilestonesFromDates({
      datesAsc: recordDates,
      idFor: communityRecordMilestoneId,
      labelFor: communityRecordMilestoneLabel,
    }),
  ];

  return sortUnlocks(unlocks);
}

export async function computeCommunityYearAchievements(
  groupId: string,
  year: number,
): Promise<AchievementUnlock[]> {
  const all = await computeCommunityAchievements(groupId);
  return filterUnlocksByYear(all, year);
}
