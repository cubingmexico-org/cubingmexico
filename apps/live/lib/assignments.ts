import type { LiveCompetitionMeta } from "./types";

export type LiveAssignmentPerson = {
  wcaUserId: number;
  name: string;
  wcaId: string | null;
  registrantId: number | null;
  countryIso2: string | null;
};

export type LiveAssignmentTimelineRow = {
  activityId: number;
  activityName: string;
  activityCode: string;
  assignmentCode: string;
  stationNumber: number | null;
  roomName: string;
  startTime: string;
  endTime: string;
  orphan: boolean;
  groupNumber: number | null;
};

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

type WcifAssignmentLike = {
  activityId?: number;
  assignmentCode?: string;
  stationNumber?: number | null;
};

type WcifPersonLike = {
  name?: string;
  wcaUserId?: number;
  wcaId?: string | null;
  registrantId?: number | null;
  countryIso2?: string | null;
  registration?: { isCompeting?: boolean } | null;
  assignments?: WcifAssignmentLike[] | null;
};

type WcifActivityLike = {
  id?: number;
  name?: string;
  activityCode?: string;
  startTime?: string;
  endTime?: string;
  childActivities?: WcifActivityLike[];
};

type LocatedActivity = {
  activity: WcifActivityLike;
  roomName: string;
};

type WcifScheduleLike = {
  persons?: WcifPersonLike[];
  schedule?: {
    venues?: {
      rooms?: {
        name?: string;
        activities?: WcifActivityLike[];
      }[];
    }[];
  };
};

export function liveAssignmentCodeLabel(code: string): string {
  switch (code) {
    case "competitor":
      return "Competidor";
    case "staff-judge":
      return "Juez";
    case "staff-scrambler":
      return "Mezclador";
    case "staff-runner":
      return "Corredor";
    default:
      return code.startsWith("staff-") ? code.slice("staff-".length) : code;
  }
}

export function parseLiveGroupNumber(activityCode: string): number | null {
  const match = /-g(\d+)$/.exec(activityCode);
  return match ? Number(match[1]) : null;
}

function findActivityById(
  wcif: WcifScheduleLike,
  activityId: number,
): LocatedActivity | null {
  for (const venue of wcif.schedule?.venues ?? []) {
    for (const room of venue.rooms ?? []) {
      for (const activity of room.activities ?? []) {
        if (activity.id === activityId) {
          return { activity, roomName: room.name ?? "—" };
        }
        for (const child of activity.childActivities ?? []) {
          if (child.id === activityId) {
            return { activity: child, roomName: room.name ?? "—" };
          }
        }
      }
    }
  }
  return null;
}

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
  const persons = (wcif as WcifScheduleLike | null)?.persons;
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

export function buildLivePersonAssignmentTimeline(
  wcif: unknown,
  wcaUserId: number,
): LiveAssignmentTimelineRow[] {
  const typed = wcif as WcifScheduleLike | null;
  const person = typed?.persons?.find((p) => p.wcaUserId === wcaUserId);
  if (!person) return [];

  const rows: LiveAssignmentTimelineRow[] = [];
  for (const assignment of person.assignments ?? []) {
    if (assignment.activityId == null || !assignment.assignmentCode) continue;
    const located = findActivityById(typed ?? {}, assignment.activityId);
    const activityCode = located?.activity.activityCode ?? "?";
    rows.push({
      activityId: assignment.activityId,
      activityName:
        located?.activity.name?.trim() || `Actividad #${assignment.activityId}`,
      activityCode,
      assignmentCode: assignment.assignmentCode,
      stationNumber: assignment.stationNumber ?? null,
      roomName: located?.roomName ?? "—",
      startTime: located?.activity.startTime ?? "",
      endTime: located?.activity.endTime ?? "",
      orphan: !located,
      groupNumber: located ? parseLiveGroupNumber(activityCode) : null,
    });
  }

  return rows.sort((a, b) => {
    const ta = a.startTime
      ? new Date(a.startTime).getTime()
      : Number.MAX_SAFE_INTEGER;
    const tb = b.startTime
      ? new Date(b.startTime).getTime()
      : Number.MAX_SAFE_INTEGER;
    return ta - tb;
  });
}

export function buildAllLiveAssignmentTimelines(
  wcif: unknown,
): Record<string, LiveAssignmentTimelineRow[]> {
  const persons = extractLiveAssignmentPersons(wcif);
  const timelines: Record<string, LiveAssignmentTimelineRow[]> = {};
  for (const person of persons) {
    timelines[String(person.wcaUserId)] = buildLivePersonAssignmentTimeline(
      wcif,
      person.wcaUserId,
    );
  }
  return timelines;
}

export function findLiveAssignmentPerson(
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
  return buildLivePersonAssignmentTimeline(wcif, person.wcaUserId);
}

export function buildLiveAssignmentRows(wcif: unknown): LiveAssignmentRow[] {
  const persons = extractLiveAssignmentPersons(wcif);
  const rows: LiveAssignmentRow[] = [];
  for (const person of persons) {
    const timeline = buildLivePersonAssignmentTimeline(wcif, person.wcaUserId);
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
