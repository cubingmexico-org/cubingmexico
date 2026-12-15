import { db } from "@workspace/db";
import { event, person, result } from "@workspace/db/schema";
import { and, eq, sql } from "drizzle-orm";
import { ranksBySingle } from "@/lib/certificates/result-format";
import type {
  EventId,
  ParticipantData,
  PodiumData,
  RegisteredPerson,
} from "@/types/wcif";

/** Neon result row used to rebuild certificate payloads without WCIF. */
export type NeonCertificateResultRow = {
  eventId: string;
  personId: string;
  personName: string | null;
  gender: "m" | "f" | "o" | null;
  roundTypeId: string | null;
  pos: number | null;
  globalPos: number;
  isDual: boolean;
  best: number;
  average: number;
  formatId: string;
};

/** Stable positive registrant id derived from a WCA ID (for UI / claim keys). */
export function syntheticRegistrantId(wcaId: string): number {
  let hash = 0;
  for (let i = 0; i < wcaId.length; i++) {
    hash = (hash * 31 + wcaId.charCodeAt(i)) | 0;
  }
  return Math.abs(hash) || 1;
}

const ROUND_ORDER: Record<string, number> = {
  "0": 0,
  "1": 1,
  "2": 2,
  "3": 3,
  d: 4,
  e: 5,
  g: 6,
  h: 7,
  b: 8,
  c: 9,
  f: 10,
};

function roundOrder(roundTypeId: string | null): number {
  if (!roundTypeId) return -1;
  return ROUND_ORDER[roundTypeId] ?? -1;
}

function rankingValueForFormat(
  formatId: string,
  best: number,
  average: number,
): number {
  return ranksBySingle({ format: formatId as "1" }) ? best : average;
}

function placeOf(row: NeonCertificateResultRow): number {
  return row.globalPos > 0 ? row.globalPos : (row.pos ?? 0);
}

/**
 * Top-3 finals from Neon rows → certificate podium entries.
 * Skips DNF/empty (`best <= 0`). Optional female filter via `gender`.
 */
export function mapNeonRowsToPodiums(
  rows: readonly NeonCertificateResultRow[],
  options?: { gender?: "f" },
): PodiumData[] {
  const eligible = rows.filter((row) => {
    if (row.best <= 0) return false;
    const isFinal =
      row.roundTypeId === "f" || row.roundTypeId === "c" || row.isDual;
    if (!isFinal) return false;
    const place = placeOf(row);
    if (place < 1 || place > 3) return false;
    if (options?.gender && row.gender !== options.gender) return false;
    return true;
  });

  const byEvent = new Map<string, NeonCertificateResultRow[]>();
  for (const row of eligible) {
    const list = byEvent.get(row.eventId) ?? [];
    list.push(row);
    byEvent.set(row.eventId, list);
  }

  const podiums: PodiumData[] = [];

  for (const [eventId, eventRows] of byEvent) {
    const byPerson = new Map<string, NeonCertificateResultRow>();
    for (const row of eventRows) {
      const existing = byPerson.get(row.personId);
      const rowPlace = placeOf(row);
      const existingPlace = existing ? placeOf(existing) : 999;
      if (
        !existing ||
        rowPlace < existingPlace ||
        (rowPlace === existingPlace &&
          row.best > 0 &&
          (existing.best <= 0 || row.best < existing.best))
      ) {
        byPerson.set(row.personId, row);
      }
    }

    const top3 = Array.from(byPerson.values())
      .sort((a, b) => placeOf(a) - placeOf(b))
      .slice(0, 3);

    for (let i = 0; i < top3.length; i++) {
      const row = top3[i]!;
      const value = rankingValueForFormat(row.formatId, row.best, row.average);
      if (value <= 0) continue;
      podiums.push({
        name: row.personName?.trim() || row.personId,
        place: i + 1,
        event: eventId as EventId,
        result: value,
      });
    }
  }

  return podiums;
}

/**
 * Per-competitor event results from Neon (latest round per event).
 */
export function mapNeonRowsToParticipants(
  rows: readonly NeonCertificateResultRow[],
): ParticipantData[] {
  type Key = string;
  const bestByPersonEvent = new Map<Key, NeonCertificateResultRow>();

  for (const row of rows) {
    const key = `${row.personId}\0${row.eventId}`;
    const existing = bestByPersonEvent.get(key);
    if (
      !existing ||
      roundOrder(row.roundTypeId) > roundOrder(existing.roundTypeId)
    ) {
      bestByPersonEvent.set(key, row);
    }
  }

  const byPerson = new Map<
    string,
    {
      name: string;
      wcaId: string;
      registrantId: number;
      results: ParticipantData["results"];
    }
  >();

  for (const row of bestByPersonEvent.values()) {
    const average = rankingValueForFormat(row.formatId, row.best, row.average);
    const entry = byPerson.get(row.personId) ?? {
      name: row.personName?.trim() || row.personId,
      wcaId: row.personId,
      registrantId: syntheticRegistrantId(row.personId),
      results: [],
    };
    entry.results.push({
      event: row.eventId as EventId,
      average,
      ranking: row.globalPos > 0 ? row.globalPos : (row.pos ?? null),
    });
    byPerson.set(row.personId, entry);
  }

  return Array.from(byPerson.values())
    .map((entry) => ({
      name: entry.name,
      wcaId: entry.wcaId,
      registrantId: entry.registrantId,
      results: entry.results.sort((a, b) => {
        const aMissing = a.average <= 0;
        const bMissing = b.average <= 0;
        if (aMissing !== bMissing) return aMissing ? 1 : -1;
        return (a.ranking ?? 0) - (b.ranking ?? 0);
      }),
    }))
    .filter((entry) => entry.results.length > 0)
    .sort((a, b) => a.name.localeCompare(b.name, "es-MX"));
}

/** Distinct registered persons from Neon competition results. */
export function mapNeonRowsToPersons(
  rows: readonly NeonCertificateResultRow[],
): RegisteredPerson[] {
  const byId = new Map<string, RegisteredPerson>();

  for (const row of rows) {
    if (byId.has(row.personId)) {
      const existing = byId.get(row.personId)!;
      const eventId = row.eventId as EventId;
      if (
        existing.registration &&
        !existing.registration.eventIds.includes(eventId)
      ) {
        existing.registration.eventIds.push(eventId);
      }
      continue;
    }

    byId.set(row.personId, {
      name: row.personName?.trim() || row.personId,
      wcaUserId: 0,
      wcaId: row.personId,
      registrantId: syntheticRegistrantId(row.personId),
      countryIso2: "XX",
      gender: row.gender,
      registration: {
        wcaRegistrationId: 0,
        eventIds: [row.eventId as EventId],
        status: "accepted",
        isCompeting: true,
      },
      avatar: null,
      roles: [],
      assignments: [],
      personalBests: [],
      extensions: [],
    });
  }

  return Array.from(byId.values()).sort((a, b) =>
    a.name.localeCompare(b.name, "es-MX"),
  );
}

const competitionResultsWhere = (competitionId: string) =>
  and(
    eq(result.competitionId, competitionId),
    sql`(
      ${result.roundTypeId} IN ('f', 'c', '1', '2', '3', '0', 'd', 'e', 'g', 'h', 'b')
      OR ${result.isDual} = true
    )`,
  );

async function fetchNeonCertificateRows(
  competitionId: string,
): Promise<NeonCertificateResultRow[]> {
  const rows = await db
    .select({
      eventId: result.eventId,
      personId: result.personId,
      personName: person.name,
      gender: person.gender,
      roundTypeId: result.roundTypeId,
      pos: result.pos,
      globalPos: result.globalPos,
      isDual: result.isDual,
      best: result.best,
      average: result.average,
      formatId: result.formatId,
    })
    .from(result)
    .innerJoin(person, eq(result.personId, person.wcaId))
    .innerJoin(event, eq(result.eventId, event.id))
    .where(competitionResultsWhere(competitionId))
    .orderBy(event.rank, result.globalPos, result.best);

  return rows.map((row) => ({
    eventId: row.eventId,
    personId: row.personId,
    personName: row.personName,
    gender: row.gender,
    roundTypeId: row.roundTypeId,
    pos: row.pos,
    globalPos: row.globalPos,
    isDual: row.isDual,
    best: row.best,
    average: row.average,
    formatId: row.formatId,
  }));
}

export async function getCertificatePodiumsFromResults(
  competitionId: string,
  options?: { gender?: "f" },
): Promise<PodiumData[]> {
  const rows = await fetchNeonCertificateRows(competitionId);
  return mapNeonRowsToPodiums(rows, options);
}

export async function getCertificateParticipantsFromResults(
  competitionId: string,
): Promise<ParticipantData[]> {
  const rows = await fetchNeonCertificateRows(competitionId);
  return mapNeonRowsToParticipants(rows);
}

export async function getCertificatePersonsFromResults(
  competitionId: string,
): Promise<RegisteredPerson[]> {
  const rows = await fetchNeonCertificateRows(competitionId);
  return mapNeonRowsToPersons(rows);
}

export async function competitionHasNeonResults(
  competitionId: string,
): Promise<boolean> {
  const [row] = await db
    .select({ id: result.id })
    .from(result)
    .where(eq(result.competitionId, competitionId))
    .limit(1);
  return Boolean(row);
}
