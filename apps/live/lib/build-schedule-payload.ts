import "server-only";

import { getPublicWcif } from "@/lib/public-wcif";
import {
  extractFullLiveSchedule,
  type LiveScheduleActivity,
} from "./full-schedule";
import type { LiveCompetitionMeta } from "./types";
import { officialLiveUrl } from "@workspace/shared/live-urls";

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
