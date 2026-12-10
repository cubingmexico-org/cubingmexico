import type { LiveAssignmentTimelineRow } from "@/lib/assignments";

function safeDate(iso: string): Date | null {
  if (!iso) return null;
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function formatAssignmentClock(iso: string): string {
  const date = safeDate(iso);
  if (!date) return "—";
  return new Intl.DateTimeFormat("es-MX", {
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export function formatAssignmentDayLabel(iso: string): string {
  const date = safeDate(iso);
  if (!date) return "Sin horario";
  const label = new Intl.DateTimeFormat("es-MX", {
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(date);
  return label.charAt(0).toUpperCase() + label.slice(1);
}

function assignmentDayKey(iso: string): string {
  const date = safeDate(iso);
  if (!date) return "unscheduled";
  return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
}

export type AssignmentDayGroup<T extends { startTime: string }> = {
  key: string;
  label: string;
  rows: T[];
};

/** Groups rows (already sorted by start time) into consecutive day buckets. */
export function groupAssignmentsByDay<T extends { startTime: string }>(
  rows: T[],
): AssignmentDayGroup<T>[] {
  const groups: AssignmentDayGroup<T>[] = [];
  for (const row of rows) {
    const key = assignmentDayKey(row.startTime);
    const last = groups[groups.length - 1];
    if (last && last.key === key) {
      last.rows.push(row);
    } else {
      groups.push({
        key,
        label: formatAssignmentDayLabel(row.startTime),
        rows: [row],
      });
    }
  }
  return groups;
}

export type AssignmentRoleKind =
  | "competitor"
  | "judge"
  | "scrambler"
  | "runner"
  | "other";

export function assignmentRoleKind(code: string): AssignmentRoleKind {
  switch (code) {
    case "competitor":
      return "competitor";
    case "staff-judge":
      return "judge";
    case "staff-scrambler":
      return "scrambler";
    case "staff-runner":
      return "runner";
    default:
      return "other";
  }
}

/** Event id from an activity code (`333-r1-g2` -> `333`), or null for `other-*`. */
export function eventIdFromActivityCode(code: string): string | null {
  const head = code.split("-")[0];
  if (!head || head === "other" || head === "?") return null;
  return head;
}

export type AssignmentRow = Pick<
  LiveAssignmentTimelineRow,
  | "activityId"
  | "activityName"
  | "activityCode"
  | "assignmentCode"
  | "stationNumber"
  | "roomName"
  | "startTime"
  | "endTime"
  | "orphan"
  | "groupNumber"
>;
