import "server-only";

import { getPublicWcif } from "@/app/(root)/competitions/[id]/_lib/queries";
import type { WcifLike } from "@/lib/competition-round-dates";
import { extractLinkedRoundIdsByRound } from "./dual-rounds";
import {
  attachLiveRoundSchedules,
  extractLiveRoundSchedules,
  type ScheduledLiveRound,
} from "./schedule";
import type { LiveCompetitionMeta } from "./types";
import { officialLiveUrl } from "./urls";
import { fetchLiveRounds } from "./wca";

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
    fetchLiveRounds(competitionId),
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
