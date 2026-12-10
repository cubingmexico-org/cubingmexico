import { buildLivePersonAssignmentTimeline } from "./assignments";
import { isStaffAssignmentCode, windowsOverlap } from "./check-in";

export type ReassignInput = {
  activityId: number;
  assignmentCode: string;
  fromWcaUserId: number;
  toWcaUserId: number;
};

export type ReassignErrorCode =
  | "same-person"
  | "not-staff"
  | "activity-not-found"
  | "source-missing"
  | "target-missing"
  | "target-not-competing"
  | "target-busy";

export const REASSIGN_ERROR_MESSAGES: Record<ReassignErrorCode, string> = {
  "same-person": "Elige a una persona distinta para el reemplazo.",
  "not-staff": "Solo se pueden reasignar roles de staff.",
  "activity-not-found": "No se encontró la actividad en el WCIF.",
  "source-missing":
    "La asignación ya no existe (alguien la cambió). Actualiza e inténtalo de nuevo.",
  "target-missing": "El reemplazo no está registrado en la competencia.",
  "target-not-competing":
    "El reemplazo no está participando en la competencia.",
  "target-busy":
    "El reemplazo ya tiene otra asignación en ese horario. Actualiza e inténtalo de nuevo.",
};

type WcifAssignment = {
  activityId: number;
  assignmentCode: string;
  stationNumber?: number | null;
};

type WcifPerson = {
  wcaUserId?: number;
  registration?: { isCompeting?: boolean } | null;
  assignments?: WcifAssignment[] | null;
};

export type ReassignResult<T> =
  | { ok: true; wcif: T }
  | { ok: false; error: ReassignErrorCode };

/**
 * Moves one staff assignment from one person to another on a copy of the WCIF.
 * Validates against the given WCIF (use the authorized, latest one) so a stale
 * UI can't overwrite someone else's change.
 */
export function applyStaffReassignment<T>(
  wcif: T,
  input: ReassignInput,
): ReassignResult<T> {
  if (input.fromWcaUserId === input.toWcaUserId) {
    return { ok: false, error: "same-person" };
  }
  if (!isStaffAssignmentCode(input.assignmentCode)) {
    return { ok: false, error: "not-staff" };
  }

  const copy = structuredClone(wcif);
  const persons = (copy as { persons?: WcifPerson[] }).persons ?? [];
  const source = persons.find((p) => p.wcaUserId === input.fromWcaUserId);
  const target = persons.find((p) => p.wcaUserId === input.toWcaUserId);

  const sourceIndex = (source?.assignments ?? []).findIndex(
    (a) =>
      a.activityId === input.activityId &&
      a.assignmentCode === input.assignmentCode,
  );
  if (!source || sourceIndex === -1) {
    return { ok: false, error: "source-missing" };
  }
  if (!target) return { ok: false, error: "target-missing" };
  if (target.registration && target.registration.isCompeting === false) {
    return { ok: false, error: "target-not-competing" };
  }

  const sourceRow = buildLivePersonAssignmentTimeline(
    copy,
    input.fromWcaUserId,
  ).find(
    (row) =>
      row.activityId === input.activityId &&
      row.assignmentCode === input.assignmentCode,
  );
  if (!sourceRow || sourceRow.orphan) {
    return { ok: false, error: "activity-not-found" };
  }

  const targetRows = buildLivePersonAssignmentTimeline(copy, input.toWcaUserId);
  const busy = targetRows.some(
    (row) =>
      row.activityId === input.activityId || windowsOverlap(sourceRow, row),
  );
  if (busy) return { ok: false, error: "target-busy" };

  const [moved] = source.assignments!.splice(sourceIndex, 1);
  target.assignments = [
    ...(target.assignments ?? []),
    {
      activityId: input.activityId,
      assignmentCode: input.assignmentCode,
      stationNumber: moved?.stationNumber ?? null,
    },
  ];

  return { ok: true, wcif: copy };
}
