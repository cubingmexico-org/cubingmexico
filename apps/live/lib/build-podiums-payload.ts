import "server-only";

import {
  buildLivePodiumGroups,
  finalRoundIds,
  type LivePodiumEventGroup,
} from "./aggregate";
import { fetchEnrichedLiveRoundDetailsBatch } from "./fetch-round-details-batch";
import { extractLinkedRoundIdsByRound } from "./dual-rounds";
import { getPublicWcif } from "./public-wcif";
import { podiumInclude, type PodiumFilter } from "./podium-filters";
import type { LiveCompetitionMeta } from "./types";
import { officialLiveUrl } from "@workspace/shared/live-urls";
import {
  fetchLiveRoundsResilient,
  finishedFreshMs,
} from "./round-details-cache";

export type LivePodiumsPayload = {
  competition: LiveCompetitionMeta;
  groups: LivePodiumEventGroup[];
  officialLiveUrl: string;
};

/**
 * `filter` narrows the podium to one group of competitors and re-ranks it.
 * Omit it for the standard overall podium.
 */
export async function buildLivePodiumsPayload(
  competitionId: string,
  meta: LiveCompetitionMeta,
  filter?: PodiumFilter,
): Promise<LivePodiumsPayload> {
  const roundsResponse = await fetchLiveRoundsResilient(
    competitionId,
    Date.now,
    finishedFreshMs(meta.endDate),
  );
  const allIds = roundsResponse.rounds.map((r) => r.id);
  const finals = finalRoundIds(roundsResponse.rounds);
  const wcif = await getPublicWcif(competitionId).catch(() => null);
  const linkedByRound = extractLinkedRoundIdsByRound(wcif);
  // A dual final is ranked across both of its rounds, so fetch the sibling too.
  const roundIds = [
    ...new Set(
      finals.flatMap((id) => {
        const sibling = linkedByRound.get(id)?.[0];
        return sibling && allIds.includes(sibling) ? [id, sibling] : [id];
      }),
    ),
  ];
  const enriched = await fetchEnrichedLiveRoundDetailsBatch(
    competitionId,
    roundIds,
    meta,
  );

  return {
    competition: meta,
    groups: buildLivePodiumGroups(
      enriched,
      allIds,
      linkedByRound,
      filter ? podiumInclude(filter, wcif) : undefined,
    ),
    officialLiveUrl: officialLiveUrl(competitionId, meta.scoretakingSoftware),
  };
}
