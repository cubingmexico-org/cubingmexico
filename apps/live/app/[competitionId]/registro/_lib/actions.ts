"use server";

import { db } from "@workspace/db";
import {
  competitionCheckIn,
  person,
  personStateOverride,
  state,
} from "@workspace/db/schema";
import { and, eq, inArray, isNull } from "drizzle-orm";
import { updateTag } from "next/cache";
import { z } from "zod";
import { getPublicWcif } from "@/lib/public-wcif";
import { getErrorMessage } from "@workspace/shared/handle-error";
import { canManageCheckIn } from "@/lib/check-in-access";
import { getCheckInStatusMap } from "@/lib/check-in-store";
import type { StoredCheckInStatus } from "@/lib/check-in";
import {
  applyStaffReassignment,
  autoReassignAbsentStaff,
  REASSIGN_ERROR_MESSAGES,
} from "@/lib/reassign";
import {
  refreshStatesAfterRosterChange,
  ROSTER_REFRESH_PENDING,
} from "@/lib/roster-refresh";
import { canEditCompetitorStates } from "@/lib/state-edit-access";
import {
  checkWcif,
  getAuthorizedWcif,
  patchWcif,
  requireWcaAccessToken,
} from "@workspace/shared/wca-wcif";
import { extractLiveWcifPersons } from "@/lib/wcif-persons";

const MAX_BULK = 2000;

const setCheckInSchema = z.object({
  competitionId: z.string().min(1).max(64),
  wcaUserIds: z.array(z.number().int().positive()).min(1).max(MAX_BULK),
  status: z.enum(["present", "absent"]).nullable(),
});

export type ActionResult =
  | {
      ok: true;
      autoAssigned?: number;
      uncoveredLeft?: number;
      warning?: string;
    }
  | { ok: false; error: string };

/**
 * Marks competitors present or absent (`null` resets them to pending).
 * Works for single people and for bulk updates. When marking absent, also
 * auto-reassigns their staff roles on the WCA WCIF when possible.
 */
export async function setCheckInStatus(input: {
  competitionId: string;
  wcaUserIds: number[];
  status: "present" | "absent" | null;
}): Promise<ActionResult> {
  try {
    const data = setCheckInSchema.parse(input);

    const wcif = await getPublicWcif(data.competitionId);
    if (!wcif) {
      return { ok: false, error: "No se pudo cargar la competencia." };
    }
    const access = await canManageCheckIn(wcif);
    if (!access.allowed) {
      return { ok: false, error: "No tienes permiso." };
    }

    const roster = new Set(
      extractLiveWcifPersons(wcif).flatMap((p) =>
        p.wcaUserId != null ? [p.wcaUserId] : [],
      ),
    );
    const ids = [...new Set(data.wcaUserIds)];
    if (ids.some((id) => !roster.has(id))) {
      return {
        ok: false,
        error: "Competidor no encontrado en esta competencia.",
      };
    }

    if (data.status === null) {
      await db
        .delete(competitionCheckIn)
        .where(
          and(
            eq(competitionCheckIn.competitionId, data.competitionId),
            inArray(competitionCheckIn.wcaUserId, ids),
          ),
        );
      return { ok: true };
    }

    await db
      .insert(competitionCheckIn)
      .values(
        ids.map((wcaUserId) => ({
          competitionId: data.competitionId,
          wcaUserId,
          status: data.status!,
          updatedBy: access.userId,
        })),
      )
      .onConflictDoUpdate({
        target: [
          competitionCheckIn.competitionId,
          competitionCheckIn.wcaUserId,
        ],
        set: {
          status: data.status,
          updatedBy: access.userId,
          updatedAt: new Date(),
        },
      });

    if (data.status !== "absent") {
      return { ok: true };
    }

    return await autoReassignAfterAbsent(wcif, data.competitionId, ids);
  } catch (err) {
    return { ok: false, error: getErrorMessage(err) };
  }
}

/**
 * Best-effort staff auto-reassign after check-in was already saved. Failures
 * become a warning so attendance is never rolled back.
 */
async function autoReassignAfterAbsent(
  publicWcif: unknown,
  competitionId: string,
  absentWcaUserIds: number[],
): Promise<ActionResult> {
  try {
    const stored = await getCheckInStatusMap(competitionId);
    const statuses = new Map<number, StoredCheckInStatus>(stored);
    for (const id of absentWcaUserIds) statuses.set(id, "absent");

    const preview = autoReassignAbsentStaff(
      publicWcif,
      statuses,
      absentWcaUserIds,
    );
    if (preview.assigned.length === 0) {
      return {
        ok: true,
        autoAssigned: 0,
        uncoveredLeft: preview.skipped.length,
      };
    }

    const token = await requireWcaAccessToken();
    const authorized = await getAuthorizedWcif<{
      formatVersion: string;
      id: string;
      persons: unknown;
      schedule: unknown;
    }>(competitionId, token);

    const result = autoReassignAbsentStaff(
      authorized,
      statuses,
      absentWcaUserIds,
    );
    if (result.assigned.length === 0) {
      return {
        ok: true,
        autoAssigned: 0,
        uncoveredLeft: result.skipped.length,
      };
    }

    const payload = {
      formatVersion: result.wcif.formatVersion,
      id: result.wcif.id,
      persons: result.wcif.persons,
      schedule: result.wcif.schedule,
    };

    const check = await checkWcif(token, payload);
    if (!check.ok) {
      return {
        ok: true,
        autoAssigned: 0,
        uncoveredLeft: result.assigned.length + result.skipped.length,
        warning: check.error,
      };
    }

    const patched = await patchWcif(competitionId, token, payload);
    if (!patched.ok) {
      return {
        ok: true,
        autoAssigned: 0,
        uncoveredLeft: result.assigned.length + result.skipped.length,
        warning: patched.error,
      };
    }

    updateTag(`wca-wcif-public-${competitionId}`);
    return {
      ok: true,
      autoAssigned: result.assigned.length,
      uncoveredLeft: result.skipped.length,
    };
  } catch (err) {
    return {
      ok: true,
      autoAssigned: 0,
      warning: getErrorMessage(err),
    };
  }
}

const reassignSchema = z.object({
  competitionId: z.string().min(1).max(64),
  activityId: z.number().int().nonnegative(),
  assignmentCode: z.string().min(1).max(64),
  fromWcaUserId: z.number().int().positive(),
  toWcaUserId: z.number().int().positive(),
});

/**
 * Moves a staff assignment to another person by patching the WCIF on the WCA
 * with the signed-in organizer's own WCA token.
 */
export async function reassignStaffAssignment(input: {
  competitionId: string;
  activityId: number;
  assignmentCode: string;
  fromWcaUserId: number;
  toWcaUserId: number;
}): Promise<ActionResult> {
  try {
    const data = reassignSchema.parse(input);

    const publicWcif = await getPublicWcif(data.competitionId);
    if (!publicWcif) {
      return { ok: false, error: "No se pudo cargar la competencia." };
    }
    const access = await canManageCheckIn(publicWcif);
    if (!access.allowed) {
      return { ok: false, error: "No tienes permiso." };
    }

    const token = await requireWcaAccessToken();
    const authorized = await getAuthorizedWcif<{
      formatVersion: string;
      id: string;
      persons: unknown;
      schedule: unknown;
    }>(data.competitionId, token);

    const result = applyStaffReassignment(authorized, data);
    if (!result.ok) {
      return { ok: false, error: REASSIGN_ERROR_MESSAGES[result.error] };
    }

    const payload = {
      formatVersion: result.wcif.formatVersion,
      id: result.wcif.id,
      persons: result.wcif.persons,
      schedule: result.wcif.schedule,
    };

    const check = await checkWcif(token, payload);
    if (!check.ok) return check;

    const patched = await patchWcif(data.competitionId, token, payload);
    if (!patched.ok) return patched;

    updateTag(`wca-wcif-public-${data.competitionId}`);
    return { ok: true };
  } catch (err) {
    return { ok: false, error: getErrorMessage(err) };
  }
}

const setCompetitorStateSchema = z.object({
  competitionId: z.string().min(1).max(64),
  wcaUserId: z.number().int().positive(),
  stateId: z.string().min(1).max(3).nullable(),
});

/**
 * Sets the state of a competitor without one. Stored by WCA user id so
 * newcomers keep it once they get a WCA ID. Existing states are never changed
 * here (that stays a superadmin action).
 */
export async function setCompetitorState(input: {
  competitionId: string;
  wcaUserId: number;
  stateId: string | null;
}): Promise<{
  data: { stateId: string | null; stateName: string | null } | null;
  error: string | null;
  warning: string | null;
}> {
  try {
    const data = setCompetitorStateSchema.parse(input);

    const wcif = await getPublicWcif(data.competitionId);
    if (!wcif) {
      return {
        data: null,
        error: "No se pudo cargar la competencia.",
        warning: null,
      };
    }
    const access = await canEditCompetitorStates(wcif);
    if (!access.allowed) {
      return { data: null, error: "No tienes permiso.", warning: null };
    }

    const target = extractLiveWcifPersons(wcif).find(
      (p) => p.wcaUserId === data.wcaUserId,
    );
    if (!target) {
      return {
        data: null,
        error: "Competidor no encontrado en esta competencia.",
        warning: null,
      };
    }

    if (data.stateId && target.countryIso2 !== "MX") {
      return {
        data: null,
        error: "Solo se puede asignar estado a competidores de México.",
        warning: null,
      };
    }

    let stateName: string | null = null;
    if (data.stateId) {
      const [row] = await db
        .select({ name: state.name })
        .from(state)
        .where(eq(state.id, data.stateId))
        .limit(1);
      if (!row) {
        return { data: null, error: "Estado inválido.", warning: null };
      }
      stateName = row.name;
    }

    let personExists = false;
    if (target.wcaId) {
      const [existing] = await db
        .select({ stateId: person.stateId })
        .from(person)
        .where(eq(person.wcaId, target.wcaId))
        .limit(1);
      personExists = Boolean(existing);
      if (existing?.stateId) {
        return {
          data: null,
          error:
            "Esta persona ya tiene un estado asignado. Contacta a un administrador para cambiarlo.",
          warning: null,
        };
      }
    }

    if (!data.stateId) {
      await db
        .delete(personStateOverride)
        .where(eq(personStateOverride.wcaUserId, data.wcaUserId));
      return {
        data: { stateId: null, stateName: null },
        error: null,
        warning: null,
      };
    }

    await db
      .insert(personStateOverride)
      .values({
        wcaUserId: data.wcaUserId,
        stateId: data.stateId,
        wcaId: target.wcaId,
        setBy: access.userId,
      })
      .onConflictDoUpdate({
        target: personStateOverride.wcaUserId,
        set: {
          stateId: data.stateId,
          wcaId: target.wcaId,
          setBy: access.userId,
        },
      });

    let warning: string | null = null;
    if (target.wcaId && personExists) {
      await db
        .update(person)
        .set({ stateId: data.stateId })
        .where(and(eq(person.wcaId, target.wcaId), isNull(person.stateId)));

      const { ok } = await refreshStatesAfterRosterChange({
        stateIds: [data.stateId],
        personIds: [target.wcaId],
      });
      warning = ok ? null : ROSTER_REFRESH_PENDING;
    }

    return {
      data: { stateId: data.stateId, stateName },
      error: null,
      warning,
    };
  } catch (err) {
    return { data: null, error: getErrorMessage(err), warning: null };
  }
}

const refreshRosterSchema = z.object({
  competitionId: z.string().min(1).max(64),
});

/**
 * Drops the cached public WCIF so the check-in roster can pick up a new
 * on-the-spot registration. Managers only.
 */
export async function refreshLiveCheckInRoster(input: {
  competitionId: string;
}): Promise<ActionResult> {
  try {
    const data = refreshRosterSchema.parse(input);

    const wcif = await getPublicWcif(data.competitionId);
    if (!wcif) {
      return { ok: false, error: "No se pudo cargar la competencia." };
    }
    const access = await canManageCheckIn(wcif);
    if (!access.allowed) {
      return { ok: false, error: "No tienes permiso." };
    }

    updateTag(`wca-wcif-public-${data.competitionId}`);
    return { ok: true };
  } catch (err) {
    return { ok: false, error: getErrorMessage(err) };
  }
}
