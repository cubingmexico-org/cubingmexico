import "server-only";

import { db } from "@workspace/db";
import { event, personStateOverride } from "@workspace/db/schema";
import { asc, eq, inArray } from "drizzle-orm";
import { getPublicWcif } from "@/lib/public-wcif";
import {
  getPersonStateMap,
  getPersonStateOverrideMap,
  type PersonStateOverrideLookup,
} from "./enrich";
import type { StoredCheckInStatus } from "./check-in";
import { getCheckInStatusMap } from "./check-in-store";
import {
  filterLivePersonResults,
  registrantIdsWithLiveResults,
  roundsWorthFetching,
  type LivePersonResultEntry,
} from "./aggregate";
import { liveRoundEventId } from "./format";
import { fetchEnrichedLiveRoundDetailsBatch } from "./fetch-round-details-batch";
import type { EnrichedLiveRoundDetails } from "./types";
import {
  getPersonAffiliations,
  type PersonAffiliations,
} from "@workspace/shared/person-affiliations";
import { getPriorBests } from "./prior-bests";
import {
  collectCompetitionBests,
  computePersonalRecords,
  summarizePersonalRecords,
  type PersonPrSummary,
} from "./stats";
import type { LiveCompetitionMeta, PersonStateEnrichment } from "./types";
import { officialLiveUrl } from "@workspace/shared/live-urls";
import { extractLiveWcifPersons, type LiveWcifPerson } from "./wcif-persons";
import {
  fetchLiveRoundsResilient,
  finishedFreshMs,
} from "./round-details-cache";

/** Event IDs from the WCIF, falling back to those persons registered for. */
function collectEventIds(wcif: unknown, persons: LiveWcifPerson[]): string[] {
  const ids = new Set<string>();
  const wcifEvents = (wcif as { events?: { id?: string }[] } | null)?.events;
  if (Array.isArray(wcifEvents)) {
    for (const e of wcifEvents) {
      if (e?.id) ids.add(e.id);
    }
  }
  for (const p of persons) {
    for (const id of p.eventIds) ids.add(id);
  }
  return [...ids];
}

export type LivePersonResultsPayload = {
  competition: LiveCompetitionMeta;
  persons: LiveWcifPerson[];
  /** Events in the competition, ordered like official WCA events. */
  events: { id: string; name: string }[];
  /** States of the competitors that have a known state. */
  states: { id: string; name: string }[];
  results: LivePersonResultEntry[];
  /**
   * Personal records set in this competition by the selected person. Null when it
   * can't be computed (no results, newcomer or foreign competitor: our history only
   * covers Mexican persons with a WCA ID).
   */
  prs: PersonPrSummary | null;
  /** Team and communities of the selected person (null when unknown). */
  affiliations: PersonAffiliations | null;
  selected: {
    wcaId: string | null;
    registrantId: number | null;
  };
  officialLiveUrl: string;
};

async function computePersonPrs(
  competitionId: string,
  meta: LiveCompetitionMeta,
  enriched: Parameters<typeof collectCompetitionBests>[0],
  results: LivePersonResultEntry[],
): Promise<PersonPrSummary | null> {
  const competitor = results[0]?.competitor;
  const personWcaId = competitor?.wca_id;
  if (!personWcaId || competitor.country_iso2 !== "MX") return null;

  const startsOn = meta.startDate
    ? new Date(`${meta.startDate}T00:00:00.000Z`)
    : null;
  if (!startsOn || Number.isNaN(startsOn.getTime())) return null;

  const person = collectCompetitionBests(enriched).get(personWcaId);
  if (!person) return null;

  try {
    const prior = await getPriorBests(competitionId, startsOn, [personWcaId]);
    return summarizePersonalRecords(computePersonalRecords(person, prior));
  } catch {
    return null;
  }
}

export async function buildLivePersonResultsPayload(
  competitionId: string,
  meta: LiveCompetitionMeta,
  filter: { wcaId?: string | null; registrantId?: number | null },
): Promise<LivePersonResultsPayload> {
  const [roundsResponse, wcif] = await Promise.all([
    fetchLiveRoundsResilient(
      competitionId,
      Date.now,
      finishedFreshMs(meta.endDate),
    ),
    getPublicWcif(competitionId).catch(() => null),
  ]);

  const basePersons = extractLiveWcifPersons(wcif);
  const [stateMap, overrideMap, checkIns] = await Promise.all([
    getPersonStateMap(
      basePersons.flatMap((p) => (p.wcaId ? [p.wcaId] : [])),
    ).catch(() => new Map<string, PersonStateEnrichment>()),
    getPersonStateOverrideMap(
      basePersons.flatMap((p) => (p.wcaUserId != null ? [p.wcaUserId] : [])),
    ).catch(() => new Map<number, PersonStateOverrideLookup>()),
    getCheckInStatusMap(competitionId).catch(
      () => new Map<number, StoredCheckInStatus>(),
    ),
  ]);

  const overridesToLink: { wcaUserId: number; wcaId: string }[] = [];
  const persons = basePersons.map((person): LiveWcifPerson => {
    const p: LiveWcifPerson = {
      ...person,
      checkInStatus:
        person.wcaUserId != null
          ? (checkIns.get(person.wcaUserId) ?? "pending")
          : "pending",
    };

    // The `persons` state wins; overrides cover newcomers and stateless people.
    const fromPersons = p.wcaId ? stateMap.get(p.wcaId) : undefined;
    if (fromPersons?.stateId) {
      return {
        ...p,
        stateId: fromPersons.stateId,
        stateName: fromPersons.stateName,
      };
    }

    const override =
      p.wcaUserId != null ? overrideMap.get(p.wcaUserId) : undefined;
    if (override && p.wcaUserId != null && p.wcaId && !override.wcaId) {
      overridesToLink.push({ wcaUserId: p.wcaUserId, wcaId: p.wcaId });
    }
    return {
      ...p,
      stateId: override?.stateId ?? null,
      stateName: override?.stateName ?? null,
    };
  });

  if (overridesToLink.length > 0) {
    // Remember the WCA ID so the importer can promote the state to `persons`.
    await Promise.all(
      overridesToLink.map((link) =>
        db
          .update(personStateOverride)
          .set({ wcaId: link.wcaId })
          .where(eq(personStateOverride.wcaUserId, link.wcaUserId)),
      ),
    ).catch(() => undefined);
  }

  const eventIds = collectEventIds(wcif, persons);
  const eventRows =
    eventIds.length > 0
      ? await db
          .select({ id: event.id, name: event.name, rank: event.rank })
          .from(event)
          .where(inArray(event.id, eventIds))
          .orderBy(asc(event.rank))
          .catch(() => [])
      : [];
  const rowById = new Map(eventRows.map((row) => [row.id, row]));
  const events = [...eventIds]
    .sort(
      (a, b) =>
        (rowById.get(a)?.rank ?? Number.MAX_SAFE_INTEGER) -
        (rowById.get(b)?.rank ?? Number.MAX_SAFE_INTEGER),
    )
    .map((id) => ({ id, name: rowById.get(id)?.name ?? id }));

  const stateById = new Map<string, string>();
  for (const p of persons) {
    if (p.stateId && p.stateName) stateById.set(p.stateId, p.stateName);
  }
  const states = [...stateById.entries()]
    .map(([id, name]) => ({ id, name }))
    .sort((a, b) => a.name.localeCompare(b.name, "es"));

  const wcaId = filter.wcaId?.trim() || null;
  const registrantId =
    filter.registrantId != null && Number.isFinite(filter.registrantId)
      ? filter.registrantId
      : null;

  let results: LivePersonResultEntry[] = [];
  let prs: PersonPrSummary | null = null;
  const selectedWcaId =
    wcaId ??
    persons.find((p) => registrantId != null && p.registrantId === registrantId)
      ?.wcaId ??
    null;
  const affiliationsPromise = selectedWcaId
    ? getPersonAffiliations(selectedWcaId).catch(() => null)
    : Promise.resolve(null);

  const lockedRounds = new Set(
    roundsResponse.rounds.filter((r) => r.state === "locked").map((r) => r.id),
  );
  const freshMsForRound = (id: string) =>
    lockedRounds.has(id) ? 60_000 : undefined;

  let enrichedForHasResults: EnrichedLiveRoundDetails[] = [];

  if (wcaId || registrantId != null) {
    // Only the person's registered events can hold their results, so skip the rest
    // (a competition can have 30+ rounds; fetching them all is slow and trips WCA's
    // rate limit). Fall back to every round when we don't know their events.
    const selectedPerson = persons.find(
      (p) =>
        (wcaId != null && p.wcaId === wcaId) ||
        (registrantId != null && p.registrantId === registrantId),
    );
    const personEvents =
      selectedPerson && selectedPerson.eventIds.length > 0
        ? new Set(selectedPerson.eventIds)
        : null;
    const roundIds = roundsWorthFetching(roundsResponse.rounds).filter(
      (id) => !personEvents || personEvents.has(liveRoundEventId(id)),
    );
    const enriched = await fetchEnrichedLiveRoundDetailsBatch(
      competitionId,
      roundIds,
      meta,
      undefined,
      { freshMsForRound },
    );
    enrichedForHasResults = enriched;
    results = filterLivePersonResults(
      enriched,
      { wcaId, registrantId },
      roundsResponse.rounds.map((r) => r.id),
    );
    prs = await computePersonPrs(competitionId, meta, enriched, results);
  } else {
    // List view: scan rounds with progress so we can mute people without results.
    const roundIds = roundsWorthFetching(roundsResponse.rounds);
    enrichedForHasResults = await fetchEnrichedLiveRoundDetailsBatch(
      competitionId,
      roundIds,
      meta,
      undefined,
      { freshMsForRound },
    );
  }

  const withResults = registrantIdsWithLiveResults(enrichedForHasResults);
  const personsWithFlags = persons.map((person) => ({
    ...person,
    hasResults: withResults.has(person.registrantId),
  }));

  return {
    competition: meta,
    persons: personsWithFlags,
    events,
    states,
    results,
    prs,
    affiliations: await affiliationsPromise,
    selected: { wcaId, registrantId },
    officialLiveUrl: officialLiveUrl(competitionId, meta.scoretakingSoftware),
  };
}
