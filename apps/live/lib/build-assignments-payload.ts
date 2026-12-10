import "server-only";

import { getPublicWcif } from "@/lib/public-wcif";
import {
  buildAllLiveAssignmentTimelines,
  buildLiveAssignmentRows,
  extractLiveAssignmentPersons,
  type LiveAssignmentsPayload,
} from "./assignments";
import type { StoredCheckInStatus } from "./check-in";
import { getCheckInStatusMap } from "./check-in-store";
import type { LiveCompetitionMeta } from "./types";
import { officialLiveUrl } from "@workspace/shared/live-urls";

export type { LiveAssignmentsPayload };

export async function buildLiveAssignmentsPayload(
  competitionId: string,
  meta: LiveCompetitionMeta,
): Promise<LiveAssignmentsPayload> {
  const [wcif, checkIns] = await Promise.all([
    getPublicWcif(competitionId).catch(() => null),
    getCheckInStatusMap(competitionId).catch(
      () => new Map<number, StoredCheckInStatus>(),
    ),
  ]);

  return {
    competition: meta,
    persons: extractLiveAssignmentPersons(wcif),
    timelines: buildAllLiveAssignmentTimelines(wcif),
    rows: buildLiveAssignmentRows(wcif),
    absentUserIds: [...checkIns.entries()]
      .filter(([, status]) => status === "absent")
      .map(([wcaUserId]) => wcaUserId),
    officialLiveUrl: officialLiveUrl(competitionId, meta.scoretakingSoftware),
  };
}
