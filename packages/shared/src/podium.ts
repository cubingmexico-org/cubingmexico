import { z } from "zod";
import { calculateAge } from "./age";

export const PODIUM_KINDS = ["general", "female", "newcomer", "age"] as const;
export type PodiumKind = (typeof PODIUM_KINDS)[number];

export const PODIUM_ROUND_SOURCES = ["final", "first"] as const;
export type PodiumRoundSource = (typeof PODIUM_ROUND_SOURCES)[number];

export const PODIUM_KIND_LABELS: Record<PodiumKind, string> = {
  general: "General",
  female: "Femenil",
  newcomer: "Novatos",
  age: "Por edad",
};

export const PODIUM_ROUND_LABELS: Record<PodiumRoundSource, string> = {
  final: "Finales",
  first: "Primeras rondas",
};

/** A podium request: who is on it and which round of each event it uses. */
export type PodiumVariant =
  | { kind: "general" }
  | { kind: "female"; round: PodiumRoundSource }
  | { kind: "newcomer"; round: PodiumRoundSource }
  | {
      kind: "age";
      minAge: number;
      maxAge: number;
      round: PodiumRoundSource;
    };

export type PodiumQuery =
  | { ok: true; variant: PodiumVariant }
  | { ok: false; message: string };

export const PODIUM_MAX_AGE = 120;

export const podiumAgeSchema = z.number().int().min(0).max(PODIUM_MAX_AGE);

export function isValidPodiumAge(value: unknown): value is number {
  return podiumAgeSchema.safeParse(value).success;
}

export function isValidAgeRange(min: unknown, max: unknown): boolean {
  return (
    isValidPodiumAge(min) && isValidPodiumAge(max) && (min as number) <= max
  );
}

function parseAge(raw: string | null): number | null {
  if (raw == null || !/^\d{1,3}$/.test(raw)) return null;
  const value = Number(raw);
  return isValidPodiumAge(value) ? value : null;
}

function parseRoundSource(raw: string | null): PodiumRoundSource | null {
  if (raw == null || raw === "final") return "final";
  if (raw === "first") return "first";
  return null;
}

/** Reads `?podium=`, `?round=`, and its age bounds. A missing value means general. */
export function parsePodiumQuery(params: URLSearchParams): PodiumQuery {
  const podium = params.get("podium");
  if (podium == null || podium === "general") {
    return { ok: true, variant: { kind: "general" } };
  }
  const round = parseRoundSource(params.get("round"));
  if (!round) {
    return { ok: false, message: "Ronda de podio inválida." };
  }
  if (podium === "female" || podium === "newcomer") {
    return { ok: true, variant: { kind: podium, round } };
  }
  if (podium === "age") {
    const minAge = parseAge(params.get("minAge"));
    const maxAge = parseAge(params.get("maxAge"));
    if (minAge == null || maxAge == null || minAge > maxAge) {
      return { ok: false, message: "Rango de edad inválido." };
    }
    return { ok: true, variant: { kind: "age", minAge, maxAge, round } };
  }
  return { ok: false, message: "Filtro de podio inválido." };
}

/** Inverse of `parsePodiumQuery`. The general podium is the empty string. */
export function serializePodiumQuery(variant: PodiumVariant): string {
  if (variant.kind === "general") return "";
  const params = new URLSearchParams({ podium: variant.kind });
  if (variant.kind === "age") {
    params.set("minAge", String(variant.minAge));
    params.set("maxAge", String(variant.maxAge));
  }
  if (variant.round === "first") params.set("round", "first");
  return params.toString();
}

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/** Parses a `YYYY-MM-DD` date as a local calendar day. */
export function localDateFromIso(isoDate: string): Date | null {
  if (!ISO_DATE_RE.test(isoDate)) return null;
  const [year, month, day] = isoDate.split("-").map(Number);
  return new Date(year!, month! - 1, day!);
}

/** Ages are taken on the competition's last day. */
export function podiumReferenceDate(
  endDate: string | null | undefined,
): Date | null {
  return endDate ? localDateFromIso(endDate) : null;
}

export function competitionYearFromIso(
  startDate: string | null | undefined,
): number | null {
  if (!startDate || !ISO_DATE_RE.test(startDate)) return null;
  return Number(startDate.slice(0, 4));
}

/** WCA IDs that may belong to someone whose first competition is this one. */
export function newcomerCandidateWcaIds(
  wcaIds: readonly (string | null | undefined)[],
  competitionYear: number,
): string[] {
  const prefix = String(competitionYear);
  return [
    ...new Set(
      wcaIds.filter((id): id is string => !!id && id.startsWith(prefix)),
    ),
  ];
}

/**
 * A newcomer has no WCA ID yet, or (once results are published) an ID from
 * the competition year that is not in `returningWcaIds`.
 */
export function isNewcomerWcaId(
  wcaId: string | null | undefined,
  competitionYear: number | null | undefined,
  returningWcaIds: ReadonlySet<string> | undefined,
): boolean {
  if (!wcaId) return true;
  if (competitionYear == null) return false;
  return (
    wcaId.startsWith(String(competitionYear)) &&
    !(returningWcaIds?.has(wcaId) ?? false)
  );
}

export type PodiumPerson = {
  registrantId: number | null;
  gender?: string | null;
  wcaId?: string | null;
  countryIso2?: string | null;
};

export type NewcomerCriteria = {
  competitionYear?: number | null;
  /** Same-year WCA IDs with results before this competition. */
  returningWcaIds?: ReadonlySet<string>;
};

export type AgeCriteria = {
  min: number;
  max: number;
  /** registrantId → YYYY-MM-DD, from the authorized WCIF (private). */
  birthdates: ReadonlyMap<number, string>;
  referenceDate: Date;
};

/** Every set field must match. An empty object accepts everyone. */
export type PodiumCriteria = {
  gender?: "f";
  newcomer?: NewcomerCriteria;
  /** ISO2 country; `null` matches nobody. */
  country?: string | null;
  age?: AgeCriteria;
};

export function podiumPredicate(
  criteria: PodiumCriteria,
): (person: PodiumPerson | null | undefined) => boolean {
  return (person) => {
    if (!person || person.registrantId == null) return false;
    if (
      criteria.country !== undefined &&
      person.countryIso2 !== criteria.country
    ) {
      return false;
    }
    if (criteria.gender && person.gender !== criteria.gender) return false;
    if (
      criteria.newcomer &&
      !isNewcomerWcaId(
        person.wcaId,
        criteria.newcomer.competitionYear,
        criteria.newcomer.returningWcaIds,
      )
    ) {
      return false;
    }
    if (criteria.age) {
      const birthdate = criteria.age.birthdates.get(person.registrantId);
      if (!birthdate) return false;
      const age = calculateAge(birthdate, criteria.age.referenceDate);
      if (age < criteria.age.min || age > criteria.age.max) return false;
    }
    return true;
  };
}

export type MedalPlace = 1 | 2 | 3;

export function medalPlace(
  place: number | null | undefined,
): MedalPlace | null {
  return place === 1 || place === 2 || place === 3 ? place : null;
}

/** DNF/DNS-only rows never reach a podium. */
export function hasPodiumResult(result: {
  best: number;
  average: number;
}): boolean {
  return result.best > 0 || result.average > 0;
}

/**
 * Competition ranking from a comparator: tied rows share a place and the
 * next place skips (1, 2, 2, 4).
 */
export function competitionPlaces<T>(
  rows: readonly T[],
  compare: (a: T, b: T) => number,
): Map<T, number> {
  const sorted = [...rows].sort(compare);
  const places = new Map<T, number>();
  sorted.forEach((row, index) => {
    const previous = sorted[index - 1];
    places.set(
      row,
      previous !== undefined && compare(previous, row) === 0
        ? places.get(previous)!
        : index + 1,
    );
  });
  return places;
}

export type PodiumSelection<T> = { row: T; place: MedalPlace };

/**
 * Medalists of one round. With `include`, only accepted rows compete and they
 * are ranked again from 1. Tied rows share a place and all of them are kept.
 */
export function selectPodium<T>(
  rows: readonly T[],
  options: {
    place: (row: T) => number | null | undefined;
    isValid?: (row: T) => boolean;
    include?: (row: T) => boolean;
    /** Defaults to true when `include` is set. */
    rerank?: boolean;
  },
): PodiumSelection<T>[] {
  const rerank = options.rerank ?? options.include != null;
  const candidates: { row: T; place: number }[] = [];
  for (const row of rows) {
    if (options.isValid && !options.isValid(row)) continue;
    if (options.include && !options.include(row)) continue;
    const place = options.place(row);
    if (place == null) continue;
    candidates.push({ row, place });
  }

  const selected: PodiumSelection<T>[] = [];
  for (const candidate of candidates) {
    const rank = rerank
      ? 1 + candidates.filter((other) => other.place < candidate.place).length
      : candidate.place;
    const medal = medalPlace(rank);
    if (medal) selected.push({ row: candidate.row, place: medal });
  }
  return selected.sort((a, b) => a.place - b.place);
}

/**
 * One row per person when a dual round lists them twice: the better place
 * wins, then the better single.
 */
export function dedupeByPersonBestPlace<T>(
  rows: readonly T[],
  options: {
    personKey: (row: T) => string;
    place: (row: T) => number;
    best: (row: T) => number;
  },
): T[] {
  const byPerson = new Map<string, T>();
  for (const row of rows) {
    const key = options.personKey(row);
    const existing = byPerson.get(key);
    if (!existing) {
      byPerson.set(key, row);
      continue;
    }
    const place = options.place(row);
    const existingPlace = options.place(existing);
    const best = options.best(row);
    const existingBest = options.best(existing);
    if (
      place < existingPlace ||
      (place === existingPlace &&
        best > 0 &&
        (existingBest <= 0 || best < existingBest))
    ) {
      byPerson.set(key, row);
    }
  }
  return [...byPerson.values()];
}
