import "server-only";

import { reportError } from "@workspace/shared/report-error";
import { WEB_APP_URL } from "@/lib/site";
import { serverEnv } from "@/lib/env";

/** Shown when a roster change saved but the backend couldn't recompute state ranks. */
export const ROSTER_REFRESH_PENDING =
  "Guardado. Los rankings estatales se actualizarán más tarde.";

const REFRESH_TIMEOUT_MS = 55_000;

/**
 * Asks the main site (`apps/web`) to bring state ranks, state records and its cached
 * pages up to date after `personIds` joined or left the states in `stateIds`.
 * Call it once the person rows are saved.
 *
 * Returns `ok: false` when the main site couldn't recompute a state (or can't be
 * reached). The roster change stays saved and the nightly `update-all` run recomputes
 * every state.
 */
export async function refreshStatesAfterRosterChange({
  stateIds,
  personIds,
}: {
  stateIds: (string | null)[];
  personIds: string[];
}): Promise<{ ok: boolean }> {
  const { CRON_SECRET } = serverEnv();
  if (!CRON_SECRET) return { ok: false };

  try {
    const response = await fetch(`${WEB_APP_URL}/api/roster-refresh`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${CRON_SECRET}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        stateIds: stateIds.filter((id): id is string => Boolean(id)),
        personIds,
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(REFRESH_TIMEOUT_MS),
    });
    if (!response.ok) {
      reportError(new Error(`roster-refresh failed (${response.status})`), {
        stateIds,
      });
      return { ok: false };
    }
    const body = (await response.json().catch(() => null)) as {
      ok?: boolean;
    } | null;
    return { ok: body?.ok === true };
  } catch (error) {
    reportError(error, { stateIds });
    return { ok: false };
  }
}
