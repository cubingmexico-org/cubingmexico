import "server-only";

import {
  buildLivePodiumGroups,
  finalRoundIds,
  type LivePodiumEventGroup,
} from "./aggregate";
import { fetchEnrichedLiveRoundDetailsBatch } from "./fetch-round-details-batch";
import type { LiveCompetitionMeta } from "./types";
import { officialLiveUrl } from "@workspace/shared/live-urls";
import { fetchLiveRounds } from "./wca";

export type LivePodiumsPayload = {
  competition: LiveCompetitionMeta;
  groups: LivePodiumEventGroup[];
  officialLiveUrl: string;
};

export async function buildLivePodiumsPayload(
  competitionId: string,
  meta: LiveCompetitionMeta,
): Promise<LivePodiumsPayload> {
  const roundsResponse = await fetchLiveRounds(competitionId);
  const allIds = roundsResponse.rounds.map((r) => r.id);
  const finals = finalRoundIds(roundsResponse.rounds);
  const enriched = await fetchEnrichedLiveRoundDetailsBatch(
    competitionId,
    finals,
    meta,
  );

  return {
    competition: meta,
    groups: buildLivePodiumGroups(enriched, allIds),
    officialLiveUrl: officialLiveUrl(competitionId, meta.scoretakingSoftware),
  };
}
