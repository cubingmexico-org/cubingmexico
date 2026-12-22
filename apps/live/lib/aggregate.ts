import { eventNames } from "@workspace/shared/events";
import { mergeDualRoundResults } from "./dual-rounds";
import {
  isLiveFinalRound,
  isLiveFirstRound,
  isLiveRoundCompleteForUi,
  liveMedalPlace,
  liveRoundEventId,
  liveRoundHasPendingPlaces,
  liveRoundLabel,
  type LiveMedalPlace,
} from "./format";
import type {
  EnrichedLiveCompetitor,
  EnrichedLiveResult,
  EnrichedLiveRoundDetails,
  LiveAttempt,
} from "./types";

export type LivePodiumEntry = {
  place: LiveMedalPlace;
  eventId: string;
  eventName: string;
  roundId: string;
  roundLabel: string;
  result: EnrichedLiveResult;
  competitor: EnrichedLiveCompetitor | null;
};

export type LivePodiumEventGroup = {
  eventId: string;
  eventName: string;
  roundId: string;
  roundLabel: string;
  entries: LivePodiumEntry[];
};

export type LiveRecordEntry = {
  eventId: string;
  eventName: string;
  roundId: string;
  roundLabel: string;
  resultType: "single" | "average";
  value: number;
  regionalTag: string | null;
  stateTag: string | null;
  femaleTag?: string | null;
  /** Strongest tag for sorting (WR > NAR > NR > SR > FNR > FSR). */
  sortTag: string;
  result: EnrichedLiveResult;
  competitor: EnrichedLiveCompetitor | null;
};

export type LivePersonResultEntry = {
  eventId: string;
  eventName: string;
  roundId: string;
  roundLabel: string;
  /** True when no later round exists for this event in the competition. */
  isFinal: boolean;
  /** True when any competitor in this round still lacks a place. */
  hasPendingPlaces: boolean;
  /** True when the round is complete for spectator UI (medals / settled). */
  isFinished: boolean;
  result: EnrichedLiveResult;
  competitor: EnrichedLiveCompetitor | null;
  attempts: LiveAttempt[];
};

const RECORD_STRENGTH: Record<string, number> = {
  WR: 0,
  NAR: 1,
  NR: 2,
  SR: 3,
  FNR: 4,
  FSR: 5,
};

const REGIONAL_TAGS = new Set(["WR", "NAR", "NR"]);
const FEMALE_RECORD_TAGS = new Set(["FNR", "FSR"]);

function competitorForResult(
  round: EnrichedLiveRoundDetails,
  result: EnrichedLiveResult,
): EnrichedLiveCompetitor | null {
  return round.competitors.find((c) => c.id === result.registration_id) ?? null;
}

function eventLabel(eventId: string): string {
  return eventNames[eventId] ?? eventId;
}

/**
 * Limits a podium to the competitors it accepts (for example one gender or an
 * age range). The accepted results are then ranked again from 1, so the top
 * three are the best among those competitors.
 */
export type LivePodiumInclude = (
  competitor: EnrichedLiveCompetitor | null,
) => boolean;

function podiumEntriesForRound(
  round: EnrichedLiveRoundDetails,
  eventId: string,
  include?: LivePodiumInclude,
): LivePodiumEntry[] {
  const candidates: {
    result: EnrichedLiveResult;
    competitor: EnrichedLiveCompetitor | null;
    place: number;
  }[] = [];

  for (const result of round.results) {
    // Skip DNS/DNF-only rows with no meaningful place value edge cases.
    if (result.best <= 0 && result.average <= 0) continue;
    const competitor = competitorForResult(round, result);
    if (include && !include(competitor)) continue;
    const place = result.local_pos ?? result.global_pos;
    if (place == null) continue;
    candidates.push({ result, competitor, place });
  }

  const entries: LivePodiumEntry[] = [];
  for (const candidate of candidates) {
    // Unfiltered podiums keep the official place. Filtered ones rank only the
    // accepted competitors, and tied results share a place.
    const rank = include
      ? 1 + candidates.filter((other) => other.place < candidate.place).length
      : candidate.place;
    const medal = liveMedalPlace(rank);
    if (!medal) continue;

    entries.push({
      place: medal,
      eventId,
      eventName: eventLabel(eventId),
      roundId: round.id,
      roundLabel: liveRoundLabel(round.id),
      result: candidate.result,
      competitor: candidate.competitor,
    });
  }
  return entries;
}

export type LivePodiumRoundSource = "final" | "first";

/** Build podium groups from enriched final or first rounds (top 3 settled places). */
export function buildLivePodiumGroups(
  rounds: readonly EnrichedLiveRoundDetails[],
  allRoundIds: readonly string[],
  /** Dual (linked) rounds: the podium combines both rounds of the pair. */
  linkedByRound: ReadonlyMap<string, string[]> = new Map(),
  /** Optional competitor filter; the podium is re-ranked among matches. */
  include?: LivePodiumInclude,
  /** Which round of each event to pull podiums from. */
  roundSource: LivePodiumRoundSource = "final",
): LivePodiumEventGroup[] {
  const roundsById = new Map(rounds.map((round) => [round.id, round]));
  const isTargetRound =
    roundSource === "first" ? isLiveFirstRound : isLiveFinalRound;
  const targetRounds = rounds
    .filter((round) => isTargetRound(round.id, allRoundIds))
    .map((round): EnrichedLiveRoundDetails => {
      const siblingId = linkedByRound.get(round.id)?.[0];
      const sibling = siblingId ? roundsById.get(siblingId) : undefined;
      if (!sibling) return round;
      const merged = mergeDualRoundResults({
        activeRoundId: round.id,
        activeResults: round.results,
        activeCompetitors: round.competitors,
        siblingResults: sibling.results,
        siblingCompetitors: sibling.competitors,
        format: round.format,
      });
      return {
        ...round,
        results: merged.results.map((result) => ({
          ...result,
          // Combined place across both rounds.
          local_pos: result.global_pos ?? result.local_pos,
        })),
        competitors: merged.competitors,
      };
    });

  const groups: LivePodiumEventGroup[] = [];

  for (const round of targetRounds) {
    const hasPendingPlaces = liveRoundHasPendingPlaces(round.results);
    if (hasPendingPlaces) continue;

    const eventId = round.results[0]?.event_id ?? liveRoundEventId(round.id);
    const entries = podiumEntriesForRound(round, eventId, include);

    if (entries.length === 0) continue;

    entries.sort((a, b) => a.place - b.place);
    groups.push({
      eventId,
      eventName: eventLabel(eventId),
      roundId: round.id,
      roundLabel: liveRoundLabel(round.id),
      entries: entries.slice(0, 3),
    });
  }

  return groups.sort((a, b) => a.eventId.localeCompare(b.eventId));
}

function strongestTag(
  regional: string | null | undefined,
  state: string | null | undefined,
  female?: string | null,
): string | null {
  const tags = [regional, state, female].filter((t): t is string => Boolean(t));
  if (tags.length === 0) return null;
  return tags.sort(
    (a, b) => (RECORD_STRENGTH[a] ?? 99) - (RECORD_STRENGTH[b] ?? 99),
  )[0]!;
}

function isRecordTag(tag: string | null | undefined): boolean {
  if (!tag) return false;
  return REGIONAL_TAGS.has(tag) || tag === "SR" || FEMALE_RECORD_TAGS.has(tag);
}

/** Collect WR/NAR/NR/SR and unofficial FNR/FSR breaks from enriched rounds. */
export function buildLiveRecordEntries(
  rounds: readonly EnrichedLiveRoundDetails[],
): LiveRecordEntry[] {
  const entries: LiveRecordEntry[] = [];

  for (const round of rounds) {
    const eventId = round.results[0]?.event_id ?? liveRoundEventId(round.id);

    for (const result of round.results) {
      const competitor = competitorForResult(round, result);

      if (
        isRecordTag(result.single_record_tag) ||
        isRecordTag(result.stateSingleRecord) ||
        isRecordTag(result.femaleSingleRecord)
      ) {
        const sortTag = strongestTag(
          result.single_record_tag,
          result.stateSingleRecord,
          result.femaleSingleRecord,
        );
        if (sortTag && result.best > 0) {
          entries.push({
            eventId,
            eventName: eventLabel(eventId),
            roundId: round.id,
            roundLabel: liveRoundLabel(round.id),
            resultType: "single",
            value: result.best,
            regionalTag: result.single_record_tag,
            stateTag: result.stateSingleRecord,
            femaleTag: result.femaleSingleRecord ?? null,
            sortTag,
            result,
            competitor,
          });
        }
      }

      if (
        isRecordTag(result.average_record_tag) ||
        isRecordTag(result.stateAverageRecord) ||
        isRecordTag(result.femaleAverageRecord)
      ) {
        const sortTag = strongestTag(
          result.average_record_tag,
          result.stateAverageRecord,
          result.femaleAverageRecord,
        );
        if (sortTag && result.average > 0) {
          entries.push({
            eventId,
            eventName: eventLabel(eventId),
            roundId: round.id,
            roundLabel: liveRoundLabel(round.id),
            resultType: "average",
            value: result.average,
            regionalTag: result.average_record_tag,
            stateTag: result.stateAverageRecord,
            femaleTag: result.femaleAverageRecord ?? null,
            sortTag,
            result,
            competitor,
          });
        }
      }
    }
  }

  return entries.sort((a, b) => {
    const byEvent = a.eventId.localeCompare(b.eventId);
    if (byEvent !== 0) return byEvent;
    const byStrength =
      (RECORD_STRENGTH[a.sortTag] ?? 99) - (RECORD_STRENGTH[b.sortTag] ?? 99);
    if (byStrength !== 0) return byStrength;
    return a.resultType.localeCompare(b.resultType);
  });
}

export function filterLivePersonResults(
  rounds: readonly EnrichedLiveRoundDetails[],
  filter: { wcaId?: string | null; registrantId?: number | null },
  /** All competition round ids (not only fetched ones) so finals detect correctly. */
  allRoundIds: readonly string[] = rounds.map((round) => round.id),
): LivePersonResultEntry[] {
  const wcaId = filter.wcaId?.trim() || null;
  const registrantId =
    filter.registrantId != null && Number.isFinite(filter.registrantId)
      ? filter.registrantId
      : null;

  if (!wcaId && registrantId == null) return [];

  const entries: LivePersonResultEntry[] = [];

  for (const round of rounds) {
    const competitor = round.competitors.find((c) => {
      if (wcaId && c.wca_id === wcaId) return true;
      if (registrantId != null && c.registrant_id === registrantId) return true;
      return false;
    });
    if (!competitor) continue;

    const result = round.results.find(
      (r) => r.registration_id === competitor.id,
    );
    if (!result) continue;

    const eventId = result.event_id || liveRoundEventId(round.id);
    entries.push({
      eventId,
      eventName: eventLabel(eventId),
      roundId: round.id,
      roundLabel: liveRoundLabel(round.id),
      isFinal: isLiveFinalRound(round.id, allRoundIds),
      hasPendingPlaces: liveRoundHasPendingPlaces(round.results),
      isFinished: isLiveRoundCompleteForUi(round, round.results),
      result,
      competitor,
      attempts: result.attempts,
    });
  }

  return entries.sort((a, b) => {
    const byEvent = a.eventId.localeCompare(b.eventId);
    if (byEvent !== 0) return byEvent;
    return a.roundId.localeCompare(b.roundId);
  });
}

/** Registrant IDs that have at least one scoretaking result row. */
export function registrantIdsWithLiveResults(
  rounds: readonly EnrichedLiveRoundDetails[],
): Set<number> {
  const withResults = new Set<number>();
  for (const round of rounds) {
    const registrantByRegistrationId = new Map(
      round.competitors.map((c) => [c.id, c.registrant_id]),
    );
    for (const result of round.results) {
      const registrantId = registrantByRegistrationId.get(
        result.registration_id,
      );
      if (registrantId != null) withResults.add(registrantId);
    }
  }
  return withResults;
}

/** Rounds that likely have results worth fetching for aggregates. */
export function roundsWorthFetching(
  rounds: readonly {
    id: string;
    completed_competitors?: number | null;
    total_competitors?: number | null;
    state: string;
  }[],
): string[] {
  return rounds
    .filter((round) => {
      if (round.state === "locked") return true;
      const completed = round.completed_competitors ?? 0;
      return completed > 0;
    })
    .map((r) => r.id);
}

export function finalRoundIds(rounds: readonly { id: string }[]): string[] {
  const ids = rounds.map((r) => r.id);
  return ids.filter((id) => isLiveFinalRound(id, ids));
}

export function firstRoundIds(rounds: readonly { id: string }[]): string[] {
  const ids = rounds.map((r) => r.id);
  return ids.filter((id) => isLiveFirstRound(id, ids));
}
