import "server-only";

import { getPublicWcif } from "@/app/(root)/competitions/[id]/_lib/queries";
import {
  filterLivePersonResults,
  roundsWorthFetching,
  type LivePersonResultEntry,
} from "./aggregate";
import { fetchEnrichedLiveRoundDetailsBatch } from "./fetch-round-details-batch";
import type { LiveCompetitionMeta } from "./types";
import { officialLiveUrl } from "./urls";
import { extractLiveWcifPersons, type LiveWcifPerson } from "./wcif-persons";
import { fetchLiveRounds } from "./wca";

export type LivePersonResultsPayload = {
  competition: LiveCompetitionMeta;
  persons: LiveWcifPerson[];
  results: LivePersonResultEntry[];
  selected: {
    wcaId: string | null;
    registrantId: number | null;
  };
  officialLiveUrl: string;
};

export async function buildLivePersonResultsPayload(
  competitionId: string,
  meta: LiveCompetitionMeta,
  filter: { wcaId?: string | null; registrantId?: number | null },
): Promise<LivePersonResultsPayload> {
  const [roundsResponse, wcif] = await Promise.all([
    fetchLiveRounds(competitionId),
    getPublicWcif(competitionId).catch(() => null),
  ]);

  const persons = extractLiveWcifPersons(wcif);
  const wcaId = filter.wcaId?.trim() || null;
  const registrantId =
    filter.registrantId != null && Number.isFinite(filter.registrantId)
      ? filter.registrantId
      : null;

  let results: LivePersonResultEntry[] = [];
  if (wcaId || registrantId != null) {
    const roundIds = roundsWorthFetching(roundsResponse.rounds);
    const enriched = await fetchEnrichedLiveRoundDetailsBatch(
      competitionId,
      roundIds,
      meta,
    );
    results = filterLivePersonResults(enriched, { wcaId, registrantId });
  }

  return {
    competition: meta,
    persons,
    results,
    selected: { wcaId, registrantId },
    officialLiveUrl: officialLiveUrl(competitionId, meta.scoretakingSoftware),
  };
}
