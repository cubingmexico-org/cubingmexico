import {
  competitionPlaces,
  hasPodiumResult,
  podiumPredicate,
  selectPodium,
  type PodiumCriteria,
  type PodiumRoundSource,
} from "@workspace/shared/podium";
import {
  compareRoundResults,
  rankingValue,
} from "@workspace/shared/result-format";
import type { Event, Person, PodiumData, Result, WCIF } from "@/types/wcif";

export type PodiumFilter = PodiumCriteria;

/**
 * Results of the target round (`first` or `final`), merged with its linked
 * rounds when it is a dual round (each competitor keeps their better result).
 * `undefined` while any of those rounds still has unranked results.
 */
function roundResults(
  event: Event,
  roundSource: PodiumRoundSource,
): { format: string; results: Result[] } | undefined {
  const targetRound =
    roundSource === "first"
      ? event.rounds[0]
      : event.rounds[event.rounds.length - 1];
  if (!targetRound) return undefined;
  const linked = new Set(targetRound.linkedRounds ?? []);
  const rounds = event.rounds.filter(
    (round) => round === targetRound || linked.has(round.id),
  );
  if (rounds.some((round) => round.results.some((r) => r.ranking === null))) {
    return undefined;
  }

  const format = targetRound.format;
  const byPerson = new Map<number, Result>();
  for (const result of rounds.flatMap((round) => round.results)) {
    const existing = byPerson.get(result.personId);
    if (!existing || compareRoundResults(format, result, existing) < 0) {
      byPerson.set(result.personId, result);
    }
  }
  return { format, results: [...byPerson.values()] };
}

function eventPodium(
  event: Event,
  persons: Map<number, Person>,
  include: (person: Person | undefined) => boolean,
  roundSource: PodiumRoundSource,
): PodiumData[] {
  const round = roundResults(event, roundSource);
  if (!round) return [];

  const valid = round.results.filter(
    (result) => persons.has(result.personId) && hasPodiumResult(result),
  );
  const places = competitionPlaces(valid, (a, b) =>
    compareRoundResults(round.format, a, b),
  );

  return selectPodium(valid, {
    place: (result) => places.get(result),
    include: (result) => include(persons.get(result.personId)),
  }).map(({ row, place }) => {
    const value = rankingValue(round.format, row.best, row.average);
    return {
      name: persons.get(row.personId)!.name,
      place,
      event: event.id,
      result: value > 0 ? value : row.best,
    };
  });
}

/**
 * Medalists of every completed event's target round (`final` by default, or
 * `first`) among the competitors that match `filter`, ranked again among them.
 * Ties share a place. Events whose target round still has unranked results are
 * skipped.
 */
export function buildPodiums(
  wcif: WCIF,
  filter: PodiumFilter,
  roundSource: PodiumRoundSource = "final",
): PodiumData[] {
  const persons = new Map<number, Person>();
  for (const person of wcif.persons) {
    if (person.registrantId !== null) persons.set(person.registrantId, person);
  }
  const include = podiumPredicate(filter);
  return wcif.events.flatMap((event) =>
    eventPodium(event, persons, include, roundSource),
  );
}
