import "server-only";

import { db } from "@workspace/db";
import { person, personStateOverride, state } from "@workspace/db/schema";
import { eq, inArray } from "drizzle-orm";
import { liveRoundEventId } from "./format";
import { getStateAverageBests, getStateSingleBests } from "./state-bests";
import {
  demoteSameDayRegionalTags,
  demoteSameDayStateRecord,
  type SameDayRecordContext,
} from "./same-day-records";
import { attachLiveStateRecords } from "./state-records";
import type {
  EnrichedLiveCompetitor,
  EnrichedLiveResult,
  EnrichedLiveRoundDetails,
  LiveCompetitor,
  LiveRoundDetails,
  PersonStateEnrichment,
  ScoretakingSoftware,
} from "./types";

export async function getPersonStateMap(
  wcaIds: string[],
): Promise<Map<string, PersonStateEnrichment>> {
  const unique = [...new Set(wcaIds.filter(Boolean))];
  if (unique.length === 0) {
    return new Map();
  }

  const rows = await db
    .select({
      wcaId: person.wcaId,
      stateId: person.stateId,
      stateName: state.name,
    })
    .from(person)
    .leftJoin(state, eq(person.stateId, state.id))
    .where(inArray(person.wcaId, unique));

  const map = new Map<string, PersonStateEnrichment>();
  for (const row of rows) {
    map.set(row.wcaId, {
      stateId: row.stateId,
      stateName: row.stateName,
    });
  }
  return map;
}

export type PersonStateOverrideLookup = PersonStateEnrichment & {
  /** WCA ID stored on the override (null until the person is seen with one). */
  wcaId: string | null;
};

/** States assigned by WCA user id (newcomers without a `persons` row). */
export async function getPersonStateOverrideMap(
  wcaUserIds: number[],
): Promise<Map<number, PersonStateOverrideLookup>> {
  const unique = [...new Set(wcaUserIds)];
  if (unique.length === 0) {
    return new Map();
  }

  const rows = await db
    .select({
      wcaUserId: personStateOverride.wcaUserId,
      stateId: personStateOverride.stateId,
      stateName: state.name,
      wcaId: personStateOverride.wcaId,
    })
    .from(personStateOverride)
    .innerJoin(state, eq(personStateOverride.stateId, state.id))
    .where(inArray(personStateOverride.wcaUserId, unique));

  return new Map(
    rows.map((row) => [
      row.wcaUserId,
      { stateId: row.stateId, stateName: row.stateName, wcaId: row.wcaId },
    ]),
  );
}

export function enrichCompetitors(
  competitors: LiveCompetitor[],
  states: Map<string, PersonStateEnrichment>,
): EnrichedLiveCompetitor[] {
  return competitors.map((competitor) => {
    const enrichment =
      competitor.wca_id != null
        ? (states.get(competitor.wca_id) ?? {
            stateId: null,
            stateName: null,
          })
        : { stateId: null, stateName: null };
    return { ...competitor, ...enrichment };
  });
}

export async function enrichLiveRoundDetails(
  round: LiveRoundDetails,
  meta: {
    competitionName: string | null;
    scoretakingSoftware: ScoretakingSoftware | null;
    /** Same-calendar-day context to reconcile record tags across competitions. */
    sameDay?: SameDayRecordContext | null;
  },
): Promise<EnrichedLiveRoundDetails> {
  const wcaIds = round.competitors
    .map((c) => c.wca_id)
    .filter((id): id is string => Boolean(id));
  const states = await getPersonStateMap(wcaIds);
  const stateless = round.competitors
    .filter((c) => !(c.wca_id && states.get(c.wca_id)?.stateId))
    .map((c) => c.user_id)
    .filter((id): id is number => typeof id === "number");
  const overrides = await getPersonStateOverrideMap(stateless).catch(
    () => new Map<number, PersonStateOverrideLookup>(),
  );
  const competitors = enrichCompetitors(round.competitors, states).map(
    (competitor) => {
      if (competitor.stateId) return competitor;
      const override = overrides.get(competitor.user_id);
      return override
        ? {
            ...competitor,
            stateId: override.stateId,
            stateName: override.stateName,
          }
        : competitor;
    },
  );

  const eventId = round.results[0]?.event_id ?? liveRoundEventId(round.id);
  const stateIds = competitors
    .map((c) => c.stateId)
    .filter((id): id is string => Boolean(id));

  const [singleBests, averageBests] = await Promise.all([
    getStateSingleBests(eventId, stateIds),
    getStateAverageBests(eventId, stateIds),
  ]);

  const competitorsByRegistrationId = new Map(
    competitors.map((c) => [c.id, c]),
  );

  // Same calendar day (9i2): another competition's better record supersedes ours.
  const dayKey = meta.sameDay?.dayKeyByRoundId[round.id] ?? null;
  const reference = dayKey
    ? (meta.sameDay?.reference ?? []).filter(
        (entry) => entry.dayKey === dayKey && entry.eventId === eventId,
      )
    : [];
  const rawResults = demoteSameDayRegionalTags(
    round.results,
    competitorsByRegistrationId,
    reference,
  );

  const tags = attachLiveStateRecords(
    rawResults,
    competitorsByRegistrationId,
    singleBests,
    averageBests,
  );

  const results: EnrichedLiveResult[] = rawResults.map((result, i) => {
    const stateId =
      competitorsByRegistrationId.get(result.registration_id)?.stateId ?? null;
    return {
      ...result,
      stateSingleRecord: demoteSameDayStateRecord(
        tags[i]!.stateSingleRecord,
        "single",
        result.best,
        stateId,
        reference,
      ),
      stateAverageRecord: demoteSameDayStateRecord(
        tags[i]!.stateAverageRecord,
        "average",
        result.average,
        stateId,
        reference,
      ),
    };
  });

  return {
    ...round,
    competitors,
    results,
    competitionName: meta.competitionName,
    scoretakingSoftware: meta.scoretakingSoftware,
  };
}
