import "server-only";

import { db } from "@workspace/db";
import { person, personStateOverride, state } from "@workspace/db/schema";
import { eq, inArray } from "drizzle-orm";
import { liveRoundEventId } from "./format";
import { getPublicWcif } from "./public-wcif";
import {
  extractWcifAvatarsByUserId,
  extractWcifGendersByUserId,
} from "./wcif-persons";
import {
  getFemaleNationalAverageBest,
  getFemaleNationalSingleBest,
  getFemaleStateAverageBests,
  getFemaleStateSingleBests,
  getStateAverageBests,
  getStateSingleBests,
} from "./state-bests";
import {
  demoteSameDayFemaleRecord,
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
      gender: person.gender,
    })
    .from(person)
    .leftJoin(state, eq(person.stateId, state.id))
    .where(inArray(person.wcaId, unique));

  const map = new Map<string, PersonStateEnrichment>();
  for (const row of rows) {
    map.set(row.wcaId, {
      stateId: row.stateId,
      stateName: row.stateName,
      gender: row.gender,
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

const LOOKUP_TTL_MS = 30_000;
const stateLookupCache = new Map<
  string,
  { value: PersonStateEnrichment | null; at: number }
>();
const overrideLookupCache = new Map<
  number,
  { value: PersonStateOverrideLookup | null; at: number }
>();

/**
 * Brief per-person cache for the state lookups done while enriching rounds. A
 * competitor appears in many rounds, so without it every round re-queries the same
 * people. Only ids that are missing or expired hit the database.
 */
async function lookupWithCache<K, V>(
  keys: K[],
  cache: Map<K, { value: V | null; at: number }>,
  query: (keys: K[]) => Promise<Map<K, V>>,
): Promise<Map<K, V>> {
  const now = Date.now();
  const out = new Map<K, V>();
  const missing: K[] = [];
  for (const key of new Set(keys)) {
    const hit = cache.get(key);
    if (hit && now - hit.at < LOOKUP_TTL_MS) {
      if (hit.value) out.set(key, hit.value);
    } else {
      missing.push(key);
    }
  }
  if (missing.length > 0) {
    const found = await query(missing);
    for (const key of missing) {
      const value = found.get(key) ?? null;
      cache.set(key, { value, at: now });
      if (value) out.set(key, value);
    }
  }
  return out;
}

/** Loads the state and state-override lookups of every competitor in `rounds` with one query each, so enriching the rounds afterwards doesn't hit the database per round. */
export async function prefetchPersonLookups(
  rounds: readonly Pick<LiveRoundDetails, "competitors">[],
): Promise<void> {
  const competitors = rounds.flatMap((round) => round.competitors);
  const states = await lookupWithCache(
    competitors.flatMap((c) => (c.wca_id ? [c.wca_id] : [])),
    stateLookupCache,
    getPersonStateMap,
  );
  await lookupWithCache(
    competitors
      .filter((c) => !(c.wca_id && states.get(c.wca_id)?.stateId))
      .map((c) => c.user_id)
      .filter((id): id is number => typeof id === "number"),
    overrideLookupCache,
    getPersonStateOverrideMap,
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
    /** When set, competitors get their WCA profile picture from the public WCIF. */
    competitionId?: string;
  },
): Promise<EnrichedLiveRoundDetails> {
  const wcaIds = round.competitors
    .map((c) => c.wca_id)
    .filter((id): id is string => Boolean(id));
  const states = await lookupWithCache(
    wcaIds,
    stateLookupCache,
    getPersonStateMap,
  );
  const stateless = round.competitors
    .filter((c) => !(c.wca_id && states.get(c.wca_id)?.stateId))
    .map((c) => c.user_id)
    .filter((id): id is number => typeof id === "number");
  const overrides = await lookupWithCache(
    stateless,
    overrideLookupCache,
    getPersonStateOverrideMap,
  ).catch(() => new Map<number, PersonStateOverrideLookup>());
  const wcif = meta.competitionId
    ? await getPublicWcif(meta.competitionId).catch(() => null)
    : null;
  const avatars = wcif
    ? extractWcifAvatarsByUserId(wcif)
    : new Map<number, string>();
  const wcifGenders = wcif
    ? extractWcifGendersByUserId(wcif)
    : new Map<number, string>();
  const competitors = enrichCompetitors(round.competitors, states)
    .map((competitor) => {
      if (competitor.stateId) return competitor;
      const override = overrides.get(competitor.user_id);
      return override
        ? {
            ...competitor,
            stateId: override.stateId,
            stateName: override.stateName,
          }
        : competitor;
    })
    .map((competitor) => {
      const avatarUrl = avatars.get(competitor.user_id);
      const gender =
        competitor.gender ?? wcifGenders.get(competitor.user_id) ?? null;
      return {
        ...competitor,
        ...(avatarUrl ? { avatarUrl } : {}),
        gender,
      };
    });

  const eventId = round.results[0]?.event_id ?? liveRoundEventId(round.id);
  const stateIds = competitors
    .map((c) => c.stateId)
    .filter((id): id is string => Boolean(id));
  const hasFemale = competitors.some((c) => c.gender === "f");

  const [
    singleBests,
    averageBests,
    femaleNationalSingleBest,
    femaleNationalAverageBest,
    femaleStateSingleBests,
    femaleStateAverageBests,
  ] = await Promise.all([
    getStateSingleBests(eventId, stateIds),
    getStateAverageBests(eventId, stateIds),
    hasFemale ? getFemaleNationalSingleBest(eventId) : Promise.resolve(null),
    hasFemale ? getFemaleNationalAverageBest(eventId) : Promise.resolve(null),
    hasFemale
      ? getFemaleStateSingleBests(eventId, stateIds)
      : Promise.resolve(new Map<string, number>()),
    hasFemale
      ? getFemaleStateAverageBests(eventId, stateIds)
      : Promise.resolve(new Map<string, number>()),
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
    hasFemale
      ? {
          nationalSingleBest: femaleNationalSingleBest,
          nationalAverageBest: femaleNationalAverageBest,
          stateSingleBests: femaleStateSingleBests,
          stateAverageBests: femaleStateAverageBests,
        }
      : undefined,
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
      femaleSingleRecord: demoteSameDayFemaleRecord(
        tags[i]!.femaleSingleRecord,
        "single",
        result.best,
        stateId,
        reference,
      ),
      femaleAverageRecord: demoteSameDayFemaleRecord(
        tags[i]!.femaleAverageRecord,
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
