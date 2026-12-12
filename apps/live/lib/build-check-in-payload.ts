import "server-only";

import { db } from "@workspace/db";
import { state } from "@workspace/db/schema";
import { asc } from "drizzle-orm";
import { getPublicWcif } from "@/lib/public-wcif";
import { buildCheckInSummary, type CheckInSummary } from "./check-in";
import { canManageCheckIn } from "./check-in-access";
import { getCheckInStatusMap } from "./check-in-store";
import { getPersonStateMap, getPersonStateOverrideMap } from "./enrich";
import { canEditCompetitorStates } from "./state-edit-access";
import type { LiveCompetitionMeta } from "./types";

export type LiveCheckInPayload = CheckInSummary & {
  competition: LiveCompetitionMeta;
  /** The viewer may change statuses and reassign staff assignments. */
  canManage: boolean;
  /** Every state, used by the picker to assign a state to a competitor. */
  allStates: { id: string; name: string }[];
  /** Whether the current user may set states of stateless competitors. */
  canEditStates: boolean;
};

export async function buildLiveCheckInPayload(
  competitionId: string,
  meta: LiveCompetitionMeta,
): Promise<LiveCheckInPayload> {
  const [wcif, statuses] = await Promise.all([
    getPublicWcif(competitionId).catch(() => null),
    getCheckInStatusMap(competitionId),
  ]);

  const summary = buildCheckInSummary(wcif, statuses);

  const [access, editAccess, stateMap, overrideMap, allStates] =
    await Promise.all([
      canManageCheckIn(wcif),
      canEditCompetitorStates(wcif).catch(() => ({
        allowed: false,
        userId: null,
      })),
      getPersonStateMap(
        summary.persons.flatMap((p) => (p.wcaId ? [p.wcaId] : [])),
      ).catch(() => new Map()),
      getPersonStateOverrideMap(summary.persons.map((p) => p.wcaUserId)).catch(
        () => new Map(),
      ),
      db
        .select({ id: state.id, name: state.name })
        .from(state)
        .orderBy(asc(state.name))
        .catch(() => [] as { id: string; name: string }[]),
    ]);

  const persons = summary.persons.map((person) => {
    const fromPersons = person.wcaId ? stateMap.get(person.wcaId) : undefined;
    if (fromPersons?.stateId) {
      return {
        ...person,
        stateId: fromPersons.stateId,
        stateName: fromPersons.stateName,
      };
    }
    const override = overrideMap.get(person.wcaUserId);
    return {
      ...person,
      stateId: override?.stateId ?? null,
      stateName: override?.stateName ?? null,
    };
  });

  return {
    ...summary,
    persons,
    competition: meta,
    canManage: access.allowed,
    allStates,
    canEditStates: editAccess.allowed,
  };
}
