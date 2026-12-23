import {
  buildPersonAssignmentTimeline,
  type AssignmentTimelineRow,
} from "@workspace/shared/wcif-schedule";
import type { LiveCompetitionMeta } from "./types";

export type LiveAssignmentPerson = {
  wcaUserId: number;
  name: string;
  wcaId: string | null;
  registrantId: number | null;
  countryIso2: string | null;
};

export type LiveAssignmentTimelineRow = AssignmentTimelineRow;

export type LiveAssignmentRow = LiveAssignmentTimelineRow & {
  wcaUserId: number;
  personName: string;
  wcaId: string | null;
  registrantId: number | null;
};

export type LiveAssignmentsPayload = {
  competition: LiveCompetitionMeta;
  persons: LiveAssignmentPerson[];
  timelines: Record<string, LiveAssignmentTimelineRow[]>;
  rows: LiveAssignmentRow[];
  /** WCA user ids marked absent in the live check-in. */
  absentUserIds: number[];
  officialLiveUrl: string;
};

type WcifPersonLike = {
  name?: string;
  wcaUserId?: number;
  wcaId?: string | null;
  registrantId?: number | null;
  countryIso2?: string | null;
  registration?: { isCompeting?: boolean } | null;
  assignments?: unknown[] | null;
};

function isIncludedPerson(person: WcifPersonLike): boolean {
  if (person.wcaUserId == null) return false;
  if (!person.name?.trim()) return false;
  if (person.registration && person.registration.isCompeting === false) {
    return false;
  }
  return (person.assignments ?? []).length > 0;
}

export function extractLiveAssignmentPersons(
  wcif: unknown,
): LiveAssignmentPerson[] {
  const persons = (wcif as { persons?: WcifPersonLike[] } | null)?.persons;
  if (!Array.isArray(persons)) return [];

  const out: LiveAssignmentPerson[] = [];
  for (const person of persons) {
    if (!isIncludedPerson(person)) continue;
    out.push({
      wcaUserId: person.wcaUserId!,
      name: person.name!.trim(),
      wcaId: person.wcaId ?? null,
      registrantId: person.registrantId ?? null,
      countryIso2: person.countryIso2 ?? null,
    });
  }

  return out.sort((a, b) => a.name.localeCompare(b.name, "es"));
}

export function buildAllLiveAssignmentTimelines(
  wcif: unknown,
): Record<string, LiveAssignmentTimelineRow[]> {
  const persons = extractLiveAssignmentPersons(wcif);
  const timelines: Record<string, LiveAssignmentTimelineRow[]> = {};
  for (const person of persons) {
    timelines[String(person.wcaUserId)] = buildPersonAssignmentTimeline(
      wcif,
      person.wcaUserId,
    );
  }
  return timelines;
}

function findLiveAssignmentPerson(
  wcif: unknown,
  filter: { wcaId: string | null; registrantId: number | null },
): LiveAssignmentPerson | null {
  const persons = extractLiveAssignmentPersons(wcif);
  if (filter.wcaId) {
    return persons.find((p) => p.wcaId === filter.wcaId) ?? null;
  }
  if (filter.registrantId != null) {
    return persons.find((p) => p.registrantId === filter.registrantId) ?? null;
  }
  return null;
}

export function buildLivePersonAssignmentsForFilter(
  wcif: unknown,
  filter: { wcaId: string | null; registrantId: number | null },
): LiveAssignmentTimelineRow[] {
  const person = findLiveAssignmentPerson(wcif, filter);
  if (!person) return [];
  return buildPersonAssignmentTimeline(wcif, person.wcaUserId);
}

export function buildLiveAssignmentRows(wcif: unknown): LiveAssignmentRow[] {
  const persons = extractLiveAssignmentPersons(wcif);
  const rows: LiveAssignmentRow[] = [];
  for (const person of persons) {
    const timeline = buildPersonAssignmentTimeline(wcif, person.wcaUserId);
    for (const row of timeline) {
      rows.push({
        ...row,
        wcaUserId: person.wcaUserId,
        personName: person.name,
        wcaId: person.wcaId,
        registrantId: person.registrantId,
      });
    }
  }

  return rows.sort((a, b) => {
    const ta = a.startTime
      ? new Date(a.startTime).getTime()
      : Number.MAX_SAFE_INTEGER;
    const tb = b.startTime
      ? new Date(b.startTime).getTime()
      : Number.MAX_SAFE_INTEGER;
    if (ta !== tb) return ta - tb;
    const byName = a.personName.localeCompare(b.personName, "es");
    if (byName !== 0) return byName;
    return a.assignmentCode.localeCompare(b.assignmentCode);
  });
}
