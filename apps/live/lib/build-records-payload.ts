import "server-only";

import {
  buildLiveRecordEntries,
  roundsWorthFetching,
  type LiveRecordEntry,
} from "./aggregate";
import { fetchEnrichedLiveRoundDetailsBatch } from "./fetch-round-details-batch";
import type { LiveCompetitionMeta } from "./types";
import { officialLiveUrl } from "@workspace/shared/live-urls";
import { fetchLiveRounds } from "./wca";

export type LiveRecordsPayload = {
  competition: LiveCompetitionMeta;
  records: LiveRecordEntry[];
  officialLiveUrl: string;
};

export async function buildLiveRecordsPayload(
  competitionId: string,
  meta: LiveCompetitionMeta,
): Promise<LiveRecordsPayload> {
  const roundsResponse = await fetchLiveRounds(competitionId);
  const roundIds = roundsWorthFetching(roundsResponse.rounds);
  const enriched = await fetchEnrichedLiveRoundDetailsBatch(
    competitionId,
    roundIds,
    meta,
  );

  return {
    competition: meta,
    records: buildLiveRecordEntries(enriched),
    officialLiveUrl: officialLiveUrl(competitionId, meta.scoretakingSoftware),
  };
}
