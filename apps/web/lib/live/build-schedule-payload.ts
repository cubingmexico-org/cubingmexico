import "server-only";

import { getPublicWcif } from "@/app/(root)/competitions/[id]/_lib/queries";
import {
  extractFullLiveSchedule,
  type LiveScheduleActivity,
} from "./full-schedule";
import type { LiveCompetitionMeta } from "./types";
import { officialLiveUrl } from "./urls";

export type LiveSchedulePayload = {
  competition: LiveCompetitionMeta;
  activities: LiveScheduleActivity[];
  officialLiveUrl: string;
};

export async function buildLiveSchedulePayload(
  competitionId: string,
  meta: LiveCompetitionMeta,
): Promise<LiveSchedulePayload> {
  const wcif = await getPublicWcif(competitionId).catch(() => null);
  const activities = extractFullLiveSchedule(wcif);

  return {
    competition: meta,
    activities,
    officialLiveUrl: officialLiveUrl(competitionId, meta.scoretakingSoftware),
  };
}
