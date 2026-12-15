import {
  buildLivePersonAssignmentTimeline,
  type LiveAssignmentTimelineRow,
} from "./assignments";
import { isOtsPerson } from "./ots-persons";
import { extractLiveWcifPersons } from "./wcif-persons";

export type CheckInStatus = "present" | "absent" | "pending";

export type StoredCheckInStatus = Exclude<CheckInStatus, "pending">;

export type CheckInPerson = {
  wcaUserId: number;
  name: string;
  wcaId: string | null;
  registrantId: number;
  countryIso2: string | null;
  stateId?: string | null;
  stateName?: string | null;
  status: CheckInStatus;
  /** Staff assignments (judge, scrambler, runner...) this person holds. */
  staffAssignmentCount: number;
};

export type CheckInCounts = {
  total: number;
  present: number;
  absent: number;
  pending: number;
};

export type ReplacementCandidate = {
  wcaUserId: number;
  name: string;
  wcaId: string | null;
  status: "present" | "pending";
  staffAssignmentCount: number;
  /** Already does this same staff role in another group. */
  hasSameRole: boolean;
  /** On-the-spot registrant (missing R1 competitor group assignment). */
  isOts: boolean;
};

export type UncoveredAssignment = {
  /** Stable key: activity + role + absent person. */
  key: string;
  activityId: number;
  activityName: string;
  activityCode: string;
  assignmentCode: string;
  stationNumber: number | null;
  roomName: string;
  startTime: string;
  endTime: string;
  groupNumber: number | null;
  absentPerson: { wcaUserId: number; name: string; wcaId: string | null };
  candidates: ReplacementCandidate[];
};

export type CheckInSummary = {
  persons: CheckInPerson[];
  counts: CheckInCounts;
  uncovered: UncoveredAssignment[];
};

const MAX_CANDIDATES = 15;

export function isStaffAssignmentCode(code: string): boolean {
  return code.startsWith("staff-");
}

function parseTime(iso: string): number | null {
  if (!iso) return null;
  const ms = new Date(iso).getTime();
  return Number.isNaN(ms) ? null : ms;
}

/** Whether two [start, end) windows overlap. Unknown times never overlap. */
export function windowsOverlap(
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

export function countCheckIns(
  persons: Pick<CheckInPerson, "status">[],
): CheckInCounts {
  const counts: CheckInCounts = {
    total: persons.length,
    present: 0,
    absent: 0,
    pending: 0,
  };
  for (const person of persons) counts[person.status] += 1;
  return counts;
}

/** Rank: OTS before others, present before pending, then role familiarity/load. */
export function compareReplacementCandidates(
  a: ReplacementCandidate,
  b: ReplacementCandidate,
): number {
  if (a.isOts !== b.isOts) return a.isOts ? -1 : 1;
  if (a.status !== b.status) return a.status === "present" ? -1 : 1;
  if (a.hasSameRole !== b.hasSameRole) return a.hasSameRole ? -1 : 1;
  if (a.staffAssignmentCount !== b.staffAssignmentCount) {
    return a.staffAssignmentCount - b.staffAssignmentCount;
  }
  return a.name.localeCompare(b.name, "es");
}

/**
 * Merges the WCIF roster with stored check-in statuses and lists the staff
 * assignments of absent people together with free replacement candidates.
 */
export function buildCheckInSummary(
  wcif: unknown,
  statuses: ReadonlyMap<number, StoredCheckInStatus>,
): CheckInSummary {
  const roster = extractLiveWcifPersons(wcif).filter(
    (p): p is typeof p & { wcaUserId: number } => p.wcaUserId != null,
  );

  const rawPersons =
    (wcif as { persons?: { wcaUserId?: number }[] } | null)?.persons ?? [];
  const rawByUserId = new Map(
    rawPersons.flatMap((p) =>
      p.wcaUserId != null ? [[p.wcaUserId, p] as const] : [],
    ),
  );
  const otsByUserId = new Map<number, boolean>();
  for (const person of roster) {
    const raw = rawByUserId.get(person.wcaUserId);
    otsByUserId.set(person.wcaUserId, raw ? isOtsPerson(raw, wcif) : false);
  }

  const timelines = new Map<number, LiveAssignmentTimelineRow[]>();
  for (const person of roster) {
    timelines.set(
      person.wcaUserId,
      buildLivePersonAssignmentTimeline(wcif, person.wcaUserId),
    );
  }

  const persons: CheckInPerson[] = roster.map((person) => ({
    wcaUserId: person.wcaUserId,
    name: person.name,
    wcaId: person.wcaId,
    registrantId: person.registrantId,
    countryIso2: person.countryIso2,
    status: statuses.get(person.wcaUserId) ?? "pending",
    staffAssignmentCount: (timelines.get(person.wcaUserId) ?? []).filter((r) =>
      isStaffAssignmentCode(r.assignmentCode),
    ).length,
  }));

  const uncovered: UncoveredAssignment[] = [];
  for (const absent of persons) {
    if (absent.status !== "absent") continue;
    for (const row of timelines.get(absent.wcaUserId) ?? []) {
      if (!isStaffAssignmentCode(row.assignmentCode) || row.orphan) continue;

      const candidates: ReplacementCandidate[] = [];
      for (const candidate of persons) {
        if (candidate.status === "absent") continue;
        if (candidate.wcaUserId === absent.wcaUserId) continue;
        const theirRows = timelines.get(candidate.wcaUserId) ?? [];
        if (theirRows.some((other) => windowsOverlap(row, other))) continue;
        candidates.push({
          wcaUserId: candidate.wcaUserId,
          name: candidate.name,
          wcaId: candidate.wcaId,
          status: candidate.status,
          staffAssignmentCount: candidate.staffAssignmentCount,
          hasSameRole: theirRows.some(
            (other) => other.assignmentCode === row.assignmentCode,
          ),
          isOts: otsByUserId.get(candidate.wcaUserId) ?? false,
        });
      }

      candidates.sort(compareReplacementCandidates);

      uncovered.push({
        key: `${row.activityId}:${row.assignmentCode}:${absent.wcaUserId}`,
        activityId: row.activityId,
        activityName: row.activityName,
        activityCode: row.activityCode,
        assignmentCode: row.assignmentCode,
        stationNumber: row.stationNumber,
        roomName: row.roomName,
        startTime: row.startTime,
        endTime: row.endTime,
        groupNumber: row.groupNumber,
        absentPerson: {
          wcaUserId: absent.wcaUserId,
          name: absent.name,
          wcaId: absent.wcaId,
        },
        candidates: candidates.slice(0, MAX_CANDIDATES),
      });
    }
  }

  uncovered.sort((a, b) => {
    const ta = parseTime(a.startTime) ?? Number.MAX_SAFE_INTEGER;
    const tb = parseTime(b.startTime) ?? Number.MAX_SAFE_INTEGER;
    if (ta !== tb) return ta - tb;
    return a.absentPerson.name.localeCompare(b.absentPerson.name, "es");
  });

  return { persons, counts: countCheckIns(persons), uncovered };
}
