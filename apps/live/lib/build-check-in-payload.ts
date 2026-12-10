import "server-only";

import { getPublicWcif } from "@/lib/public-wcif";
import { buildCheckInSummary, type CheckInSummary } from "./check-in";
import { canManageCheckIn } from "./check-in-access";
import { getCheckInStatusMap } from "./check-in-store";
import type { LiveCompetitionMeta } from "./types";

export type LiveCheckInPayload = CheckInSummary & {
  competition: LiveCompetitionMeta;
  /** The viewer may change statuses and reassign staff assignments. */
  canManage: boolean;
};

export async function buildLiveCheckInPayload(
  competitionId: string,
  meta: LiveCompetitionMeta,
): Promise<LiveCheckInPayload> {
  const [wcif, statuses] = await Promise.all([
    getPublicWcif(competitionId).catch(() => null),
    getCheckInStatusMap(competitionId),
  ]);

  const access = await canManageCheckIn(wcif);

  return {
    ...buildCheckInSummary(wcif, statuses),
    competition: meta,
    canManage: access.allowed,
  };
}
