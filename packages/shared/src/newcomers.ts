import "server-only";

import {
  competitionYearFromIso,
  newcomerCandidateWcaIds,
  type NewcomerCriteria,
} from "./podium";
import { wcaIdsWithPriorResults } from "./prior-results";

/**
 * Newcomer criteria for a competition. Same-year WCA IDs among `wcaIds` count
 * as newcomers unless that person has earlier results.
 */
export async function resolveNewcomerCriteria(
  competitionId: string,
  startDate: string | null | undefined,
  wcaIds: readonly (string | null | undefined)[],
): Promise<NewcomerCriteria> {
  const competitionYear = competitionYearFromIso(startDate);
  if (competitionYear == null) return {};
  const returningWcaIds = await wcaIdsWithPriorResults(
    competitionId,
    new Date(`${startDate}T00:00:00.000Z`),
    newcomerCandidateWcaIds(wcaIds, competitionYear),
  );
  return { competitionYear, returningWcaIds };
}
