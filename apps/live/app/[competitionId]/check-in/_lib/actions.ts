"use server";

import { db } from "@workspace/db";
import { competitionCheckIn } from "@workspace/db/schema";
import { and, eq, inArray } from "drizzle-orm";
import { updateTag } from "next/cache";
import { z } from "zod";
import { getPublicWcif } from "@/lib/public-wcif";
import { getErrorMessage } from "@workspace/shared/handle-error";
import { canManageCheckIn } from "@/lib/check-in-access";
import {
  applyStaffReassignment,
  REASSIGN_ERROR_MESSAGES,
} from "@/lib/reassign";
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

export type ActionResult = { ok: true } | { ok: false; error: string };

/**
 * Marks competitors present or absent (`null` resets them to pending).
 * Works for single people and for bulk updates.
 */
export async function setCheckInStatus(input: {
  competitionId: string;
  wcaUserIds: number[];
  status: "present" | "absent" | null;
}): Promise<ActionResult> {
  try {
    const data = setCheckInSchema.parse(input);

    const wcif = await getPublicWcif(data.competitionId);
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

    return { ok: true };
  } catch (err) {
    return { ok: false, error: getErrorMessage(err) };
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
