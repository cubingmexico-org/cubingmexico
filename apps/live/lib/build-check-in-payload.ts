import "server-only";

import { db } from "@workspace/db";
import { state } from "@workspace/db/schema";
import { asc } from "drizzle-orm";
import { getPublicWcif } from "@/lib/public-wcif";
import { buildCheckInSummary, type CheckInSummary } from "./check-in";
import { canManageCheckIn } from "./check-in-access";
import { getCheckInStatusMap } from "./check-in-store";
import { getPersonStateMap, getPersonStateOverrideMap } from "./enrich";
import { buildGiveawayRoster, type GiveawayPerson } from "./giveaway";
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
  /** Competing roster plus non-competing staff/organizers for giveaways. */
  giveawayPersons: GiveawayPerson[];
};

type StateLookup = {
  stateId: string | null;
  stateName: string | null;
};

function enrichPersonState<
  T extends {
    wcaUserId: number;
    wcaId: string | null;
    stateId?: string | null;
    stateName?: string | null;
  },
>(
  person: T,
  stateMap: Map<string, StateLookup>,
  overrideMap: Map<number, StateLookup>,
): T {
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
}

export async function buildLiveCheckInPayload(
  competitionId: string,
  meta: LiveCompetitionMeta,
): Promise<LiveCheckInPayload> {
  const [wcif, statuses] = await Promise.all([
    getPublicWcif(competitionId).catch(() => null),
    getCheckInStatusMap(competitionId),
  ]);

  const summary = buildCheckInSummary(wcif, statuses);
  const giveawayRoster = buildGiveawayRoster(wcif, statuses);

  const wcaIds = [
    ...summary.persons.flatMap((p) => (p.wcaId ? [p.wcaId] : [])),
    ...giveawayRoster.flatMap((p) => (p.wcaId ? [p.wcaId] : [])),
  ];
  const wcaUserIds = [
    ...summary.persons.map((p) => p.wcaUserId),
    ...giveawayRoster.map((p) => p.wcaUserId),
  ];

  const [access, editAccess, stateMap, overrideMap, allStates] =
    await Promise.all([
      canManageCheckIn(wcif),
      canEditCompetitorStates(wcif).catch(() => ({
        allowed: false,
        userId: null,
      })),
      getPersonStateMap(wcaIds).catch(() => new Map()),
      getPersonStateOverrideMap(wcaUserIds).catch(() => new Map()),
      db
        .select({ id: state.id, name: state.name })
        .from(state)
        .orderBy(asc(state.name))
        .catch(() => [] as { id: string; name: string }[]),
    ]);

  const persons = summary.persons.map((person) =>
    enrichPersonState(person, stateMap, overrideMap),
  );
  const giveawayPersons = giveawayRoster.map((person) =>
    enrichPersonState(person, stateMap, overrideMap),
  );

  return {
    ...summary,
    persons,
    giveawayPersons,
    competition: meta,
    canManage: access.allowed,
    allStates,
    canEditStates: editAccess.allowed,
  };
}
