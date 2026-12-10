import "server-only";

import { getPublicWcif } from "@/lib/public-wcif";
import type { WcifLike } from "@workspace/shared/competition-round-dates";
import { extractLinkedRoundIdsByRound } from "./dual-rounds";
import {
  attachLiveRoundSchedules,
  extractLiveRoundSchedules,
  type ScheduledLiveRound,
} from "./schedule";
import type { LiveCompetitionMeta } from "./types";
import { officialLiveUrl } from "@workspace/shared/live-urls";
import {
  fetchLiveRoundsResilient,
  finishedFreshMs,
} from "./round-details-cache";

export type LiveRoundsPayload = {
  competition: LiveCompetitionMeta;
  rounds: ScheduledLiveRound[];
  officialLiveUrl: string;
};

export async function buildLiveRoundsPayload(
  competitionId: string,
  meta: LiveCompetitionMeta,
): Promise<LiveRoundsPayload> {
  const [roundsResponse, wcif] = await Promise.all([
    fetchLiveRoundsResilient(
      competitionId,
      Date.now,
      finishedFreshMs(meta.endDate),
    ),
    getPublicWcif(competitionId).catch(() => null),
  ]);

  const schedules = extractLiveRoundSchedules(wcif as WcifLike | null);
  const linkedByRound = extractLinkedRoundIdsByRound(wcif);
  const rounds = attachLiveRoundSchedules(roundsResponse.rounds, schedules).map(
    (round): ScheduledLiveRound => ({
      ...round,
      linkedRoundIds: linkedByRound.get(round.id) ?? [],
    }),
  );

  return {
    competition: meta,
    rounds,
    officialLiveUrl: officialLiveUrl(competitionId, meta.scoretakingSoftware),
  };
}
