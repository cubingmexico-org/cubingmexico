import "server-only";

import {
  buildLivePodiumGroups,
  finalRoundIds,
  firstRoundIds,
  type LivePodiumEventGroup,
  type LivePodiumRoundSource,
} from "./aggregate";
import { fetchEnrichedLiveRoundDetailsBatch } from "./fetch-round-details-batch";
import { extractLinkedRoundIdsByRound } from "./dual-rounds";
import { getPublicWcif } from "./public-wcif";
import { podiumInclude, type PodiumFilter } from "./podium-filters";
import type { LiveCompetitionMeta } from "./types";
import { officialLiveUrl } from "@workspace/shared/live-urls";
import { resolveNewcomerCriteria } from "@workspace/shared/newcomers";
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
  roundSource: LivePodiumRoundSource = "final",
): Promise<LivePodiumsPayload> {
  const roundsResponse = await fetchLiveRoundsResilient(
    competitionId,
    Date.now,
    finishedFreshMs(meta.endDate),
  );
  const allIds = roundsResponse.rounds.map((r) => r.id);
  const targetRounds =
    roundSource === "first"
      ? firstRoundIds(roundsResponse.rounds)
      : finalRoundIds(roundsResponse.rounds);
  const wcif = await getPublicWcif(competitionId).catch(() => null);
  const linkedByRound = extractLinkedRoundIdsByRound(wcif);
  // A dual round is ranked across both of its rounds, so fetch the sibling too.
  const roundIds = [
    ...new Set(
      targetRounds.flatMap((id) => {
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

  const resolvedFilter: PodiumFilter | undefined =
    filter?.kind === "newcomer"
      ? {
          kind: "newcomer",
          ...(await resolveNewcomerCriteria(
            competitionId,
            meta.startDate,
            enriched.flatMap((round) => round.competitors.map((c) => c.wca_id)),
          )),
        }
      : filter;

  return {
    competition: meta,
    groups: buildLivePodiumGroups(
      enriched,
      allIds,
      linkedByRound,
      resolvedFilter ? podiumInclude(resolvedFilter, wcif) : undefined,
      roundSource,
    ),
    officialLiveUrl: officialLiveUrl(competitionId, meta.scoretakingSoftware),
  };
}
