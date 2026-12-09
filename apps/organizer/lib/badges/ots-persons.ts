import type { ExtendedPerson, WCIF } from "@/types/wcif";
import {
  findActivityById,
  parseRoundActivityCode,
} from "@/lib/groups/wcif-schedule";

/**
 * Groupifier OTS: accepted competing people registered for an event whose R1
 * has schedule groups, but who lack a competitor assignment for that R1.
 */
export function isOtsPerson(person: ExtendedPerson, wcif: WCIF): boolean {
  const registration = person.registration;
  if (!registration || registration.isCompeting === false) return false;
  if (registration.status && registration.status !== "accepted") return false;

  const eventIds = registration.eventIds ?? [];
  if (eventIds.length === 0) return false;

  for (const eventId of eventIds) {
    const roundId = `${eventId}-r1`;
    if (!roundHasGroupActivities(wcif, roundId)) continue;

    const hasCompetitorAssignment = (person.assignments ?? []).some(
      (assignment) => {
        if (assignment.assignmentCode !== "competitor") return false;
        const located = findActivityById(wcif, assignment.activityId);
        if (!located) return false;
        return located.activity.activityCode.startsWith(roundId);
      },
    );

    if (!hasCompetitorAssignment) return true;
  }

  return false;
}

function roundHasGroupActivities(wcif: WCIF, roundId: string): boolean {
  for (const venue of wcif.schedule?.venues ?? []) {
    for (const room of venue.rooms ?? []) {
      for (const activity of room.activities ?? []) {
        if (!activity.activityCode.startsWith(roundId)) continue;
        if ((activity.childActivities?.length ?? 0) > 0) return true;
        const parsed = parseRoundActivityCode(activity.activityCode);
        // Some schedules put group codes directly on leaf activities.
        if (parsed && /-g\d+/.test(activity.activityCode)) return true;
      }
    }
  }
  return false;
}
