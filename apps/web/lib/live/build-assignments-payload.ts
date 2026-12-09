import "server-only";

import { getPublicWcif } from "@/app/(root)/competitions/[id]/_lib/queries";
import {
  buildAllLiveAssignmentTimelines,
  buildLiveAssignmentRows,
  extractLiveAssignmentPersons,
  type LiveAssignmentsPayload,
} from "./assignments";
import type { LiveCompetitionMeta } from "./types";
import { officialLiveUrl } from "./urls";

export type { LiveAssignmentsPayload };

export async function buildLiveAssignmentsPayload(
  competitionId: string,
  meta: LiveCompetitionMeta,
): Promise<LiveAssignmentsPayload> {
  const wcif = await getPublicWcif(competitionId).catch(() => null);

  return {
    competition: meta,
    persons: extractLiveAssignmentPersons(wcif),
    timelines: buildAllLiveAssignmentTimelines(wcif),
    rows: buildLiveAssignmentRows(wcif),
    officialLiveUrl: officialLiveUrl(competitionId, meta.scoretakingSoftware),
  };
}
