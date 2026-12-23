import { parseRoundActivityCode } from "./competition-round-dates";

type ActivityNode = {
  id?: number;
  activityCode?: string;
  childActivities?: readonly ActivityNode[] | null;
};

type ScheduleLike<A> = {
  schedule?: {
    venues?:
      | {
          id?: number;
          rooms?:
            | { id?: number; name?: string; activities?: A[] | null }[]
            | null;
        }[]
      | null;
  } | null;
};

export type LocatedActivity<A> = {
  activity: A;
  roomId: number;
  roomName: string;
  venueId: number;
};

/**
 * A schedule activity (or one of its child group activities) by id. Child
 * activities are assumed to have the same shape as their parents.
 */
export function findActivityById<A extends ActivityNode>(
  wcif: ScheduleLike<A> | null | undefined,
  activityId: number,
): LocatedActivity<A> | null {
  for (const venue of wcif?.schedule?.venues ?? []) {
    for (const room of venue.rooms ?? []) {
      for (const activity of room.activities ?? []) {
        const match =
          activity.id === activityId
            ? activity
            : ((activity.childActivities ?? []).find(
                (child) => child.id === activityId,
              ) as A | undefined);
        if (match) {
          return {
            activity: match,
            roomId: room.id ?? -1,
            roomName: room.name ?? "—",
            venueId: venue.id ?? -1,
          };
        }
      }
    }
  }
  return null;
}

/** Group number from `333-r1-g2` → 2. */
export function parseGroupNumber(activityCode: string): number | null {
  const match = /-g(\d+)$/.exec(activityCode);
  return match ? Number(match[1]) : null;
}

function parseTime(iso: string | null | undefined): number | null {
  if (!iso) return null;
  const ms = new Date(iso).getTime();
  return Number.isNaN(ms) ? null : ms;
}

/** Whether two [start, end) windows overlap. Unknown times never overlap. */
export function timesOverlap(
  a: { startTime: string; endTime: string },
  b: { startTime: string; endTime: string },
): boolean {
  const aStart = parseTime(a.startTime);
  const aEnd = parseTime(a.endTime);
  const bStart = parseTime(b.startTime);
  const bEnd = parseTime(b.endTime);
  if (aStart == null || aEnd == null || bStart == null || bEnd == null) {
    return false;
  }
  return aStart < bEnd && bStart < aEnd;
}

export const ASSIGNMENT_CODE_LABELS: Record<string, string> = {
  competitor: "Competidor",
  "staff-judge": "Juez",
  "staff-scrambler": "Mezclador",
  "staff-runner": "Corredor",
};

/** Spanish label for a WCIF assignment code; other staff codes drop `staff-`. */
export function assignmentCodeLabel(code: string): string {
  return (
    ASSIGNMENT_CODE_LABELS[code] ??
    (code.startsWith("staff-") ? code.slice("staff-".length) : code)
  );
}

type TimelineActivity = {
  id?: number;
  name?: string;
  activityCode?: string;
  startTime?: string;
  endTime?: string;
  childActivities?: TimelineActivity[] | null;
};

type TimelinePerson = {
  wcaUserId?: number;
  assignments?:
    | {
        activityId?: number;
        assignmentCode?: string;
        stationNumber?: number | null;
      }[]
    | null;
};

type TimelineWcif = ScheduleLike<TimelineActivity> & {
  persons?: TimelinePerson[] | null;
};

export type AssignmentTimelineRow = {
  activityId: number;
  activityName: string;
  activityCode: string;
  assignmentCode: string;
  stationNumber: number | null;
  roomName: string;
  startTime: string;
  endTime: string;
  /** The assignment points at an activity missing from the schedule. */
  orphan: boolean;
  groupNumber: number | null;
};

function startTimeOrLast(iso: string): number {
  return parseTime(iso) ?? Number.MAX_SAFE_INTEGER;
}

/** One person's assignments with their schedule details, by start time. */
export function buildPersonAssignmentTimeline(
  wcif: unknown,
  wcaUserId: number,
): AssignmentTimelineRow[] {
  const typed = wcif as TimelineWcif | null | undefined;
  const person = typed?.persons?.find((p) => p.wcaUserId === wcaUserId);
  if (!person) return [];

  const rows: AssignmentTimelineRow[] = [];
  for (const assignment of person.assignments ?? []) {
    if (assignment.activityId == null || !assignment.assignmentCode) continue;
    const located = findActivityById(typed, assignment.activityId);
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
      groupNumber: located ? parseGroupNumber(activityCode) : null,
    });
  }

  return rows.sort(
    (a, b) => startTimeOrLast(a.startTime) - startTimeOrLast(b.startTime),
  );
}

export type OtsPerson = {
  registration?: {
    status?: string;
    isCompeting?: boolean;
    eventIds?: readonly string[];
  } | null;
  assignments?:
    | readonly { activityId?: number; assignmentCode?: string }[]
    | null;
};

type OtsActivity = {
  id?: number;
  activityCode?: string;
  childActivities?: OtsActivity[] | null;
};

function roundHasGroupActivities(
  wcif: ScheduleLike<OtsActivity> | null | undefined,
  roundId: string,
): boolean {
  for (const venue of wcif?.schedule?.venues ?? []) {
    for (const room of venue.rooms ?? []) {
      for (const activity of room.activities ?? []) {
        if (!activity.activityCode?.startsWith(roundId)) continue;
        if ((activity.childActivities?.length ?? 0) > 0) return true;
        // Some schedules put group codes directly on leaf activities.
        if (
          parseRoundActivityCode(activity.activityCode) &&
          /-g\d+/.test(activity.activityCode)
        ) {
          return true;
        }
      }
    }
  }
  return false;
}

/**
 * Groupifier OTS: accepted competing people registered for an event whose R1
 * has schedule groups, but who lack a competitor assignment for that R1.
 */
export function isOtsPerson(person: OtsPerson, wcif: unknown): boolean {
  const registration = person.registration;
  if (!registration || registration.isCompeting === false) return false;
  if (registration.status && registration.status !== "accepted") return false;

  const eventIds = registration.eventIds ?? [];
  if (eventIds.length === 0) return false;

  const typed = wcif as ScheduleLike<OtsActivity> | null | undefined;

  for (const eventId of eventIds) {
    const roundId = `${eventId}-r1`;
    if (!roundHasGroupActivities(typed, roundId)) continue;

    const hasCompetitorAssignment = (person.assignments ?? []).some(
      (assignment) => {
        if (assignment.assignmentCode !== "competitor") return false;
        if (assignment.activityId == null) return false;
        const located = findActivityById(typed, assignment.activityId);
        return located?.activity.activityCode?.startsWith(roundId) ?? false;
      },
    );

    if (!hasCompetitorAssignment) return true;
  }

  return false;
}
