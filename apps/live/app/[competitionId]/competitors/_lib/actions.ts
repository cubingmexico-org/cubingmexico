"use server";

import { db } from "@workspace/db";
import { person, personStateOverride, state } from "@workspace/db/schema";
import { and, eq, isNull } from "drizzle-orm";
import { z } from "zod";
import { getPublicWcif } from "@/lib/public-wcif";
import { getErrorMessage } from "@workspace/shared/handle-error";
import { canEditCompetitorStates } from "@/lib/state-edit-access";
import { extractLiveWcifPersons } from "@/lib/wcif-persons";
import {
  refreshStatesAfterRosterChange,
  ROSTER_REFRESH_PENDING,
} from "@/lib/roster-refresh";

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
