import { calculateAge } from "@workspace/shared/age";
import type { LivePodiumInclude, LivePodiumRoundSource } from "./aggregate";
import type { EnrichedLiveCompetitor } from "./types";

/** What the client asked for in `?podium=`. "By state" is client-side only. */
export type PodiumVariant =
  | { kind: "general" }
  | { kind: "female"; round: LivePodiumRoundSource }
  | { kind: "newcomer"; round: LivePodiumRoundSource }
  | {
      kind: "age";
      minAge: number;
      maxAge: number;
      round: LivePodiumRoundSource;
    };

/** A variant with the data the server needs to compute it. */
export type PodiumFilter =
  | { kind: "female" }
  | { kind: "newcomer" }
  | {
      kind: "age";
      minAge: number;
      maxAge: number;
      /** registrantId → YYYY-MM-DD, from the authorized WCIF (private). */
      birthdates: ReadonlyMap<number, string>;
      /** Competition's last day, the same reference date certificates use. */
      referenceDate: Date;
    };

export type PodiumQuery =
  | { ok: true; variant: PodiumVariant }
  | { ok: false; message: string };

const MAX_AGE = 120;
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function parseAge(raw: string | null): number | null {
  if (raw == null || !/^\d{1,3}$/.test(raw)) return null;
  const value = Number(raw);
  return value <= MAX_AGE ? value : null;
}

function parseRoundSource(raw: string | null): LivePodiumRoundSource | null {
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
  if (podium === "female") {
    return { ok: true, variant: { kind: "female", round } };
  }
  if (podium === "newcomer") {
    return { ok: true, variant: { kind: "newcomer", round } };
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

/** registrantId → gender ("m" | "f" | "o") from the public WCIF. */
export function genderByRegistrantId(wcif: unknown): Map<number, string> {
  const persons = (
    wcif as {
      persons?: { registrantId?: number | null; gender?: string | null }[];
    } | null
  )?.persons;
  const map = new Map<number, string>();
  if (!Array.isArray(persons)) return map;
  for (const person of persons) {
    if (person.registrantId == null || !person.gender) continue;
    map.set(person.registrantId, person.gender);
  }
  return map;
}

/** registrantId → YYYY-MM-DD from the authorized WCIF (private field). */
export function birthdatesByRegistrantId(wcif: unknown): Map<number, string> {
  const persons = (
    wcif as {
      persons?: { registrantId?: number | null; birthdate?: string }[];
    } | null
  )?.persons;
  const map = new Map<number, string>();
  if (!Array.isArray(persons)) return map;
  for (const person of persons) {
    if (person.registrantId == null || !person.birthdate) continue;
    if (!ISO_DATE_RE.test(person.birthdate)) continue;
    map.set(person.registrantId, person.birthdate);
  }
  return map;
}

/** Turns a filter into the predicate the podium builder uses. */
export function podiumInclude(
  filter: PodiumFilter,
  publicWcif: unknown,
): LivePodiumInclude {
  if (filter.kind === "female") {
    const genders = genderByRegistrantId(publicWcif);
    return (competitor: EnrichedLiveCompetitor | null) =>
      competitor != null && genders.get(competitor.registrant_id) === "f";
  }

  if (filter.kind === "newcomer") {
    return (competitor: EnrichedLiveCompetitor | null) =>
      competitor != null && !competitor.wca_id;
  }

  return (competitor: EnrichedLiveCompetitor | null) => {
    if (!competitor) return false;
    const birthdate = filter.birthdates.get(competitor.registrant_id);
    if (!birthdate) return false;
    const age = calculateAge(birthdate, filter.referenceDate);
    return age >= filter.minAge && age <= filter.maxAge;
  };
}

/** Parses a `YYYY-MM-DD` competition end date as a local calendar day. */
export function localDateFromIso(isoDate: string): Date | null {
  if (!ISO_DATE_RE.test(isoDate)) return null;
  const [year, month, day] = isoDate.split("-").map(Number);
  return new Date(year!, month! - 1, day!);
}
