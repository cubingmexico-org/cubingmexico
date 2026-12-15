import { parseRoundActivityCode } from "@workspace/shared/competition-round-dates";

type OtsAssignment = {
  activityId?: number;
  assignmentCode?: string;
};

export type OtsPerson = {
  wcaUserId?: number;
  registration?: {
    status?: string;
    isCompeting?: boolean;
    eventIds?: string[];
  } | null;
  assignments?: OtsAssignment[] | null;
};

type OtsActivity = {
  id?: number;
  activityCode?: string;
  childActivities?: OtsActivity[];
};

type OtsWcif = {
  schedule?: {
    venues?: {
      rooms?: {
        activities?: OtsActivity[];
      }[];
    }[];
  };
};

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

  const typed = wcif as OtsWcif;

  for (const eventId of eventIds) {
    const roundId = `${eventId}-r1`;
    if (!roundHasGroupActivities(typed, roundId)) continue;

    const hasCompetitorAssignment = (person.assignments ?? []).some(
      (assignment) => {
        if (assignment.assignmentCode !== "competitor") return false;
        if (assignment.activityId == null) return false;
        const activity = findActivityById(typed, assignment.activityId);
        if (!activity?.activityCode) return false;
        return activity.activityCode.startsWith(roundId);
      },
    );

    if (!hasCompetitorAssignment) return true;
  }

  return false;
}

function findActivityById(
  wcif: OtsWcif,
  activityId: number,
): OtsActivity | null {
  for (const venue of wcif.schedule?.venues ?? []) {
    for (const room of venue.rooms ?? []) {
      for (const activity of room.activities ?? []) {
        if (activity.id === activityId) return activity;
        for (const child of activity.childActivities ?? []) {
          if (child.id === activityId) return child;
        }
      }
    }
  }
  return null;
}

function roundHasGroupActivities(wcif: OtsWcif, roundId: string): boolean {
  for (const venue of wcif.schedule?.venues ?? []) {
    for (const room of venue.rooms ?? []) {
      for (const activity of room.activities ?? []) {
        if (!activity.activityCode?.startsWith(roundId)) continue;
        if ((activity.childActivities?.length ?? 0) > 0) return true;
        const parsed = parseRoundActivityCode(activity.activityCode);
        // Some schedules put group codes directly on leaf activities.
        if (parsed && /-g\d+/.test(activity.activityCode)) return true;
      }
    }
  }
  return false;
}
