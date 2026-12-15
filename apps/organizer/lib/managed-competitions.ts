import { cache } from "react";
import { headers } from "next/headers";
import { getCompetitionsManagedByUser } from "@/db/queries";
import { auth } from "@/lib/auth";
import type { Competition } from "@/types/wca";

export type ManagedCompetitionsResult =
  | { ok: true; competitions: Competition[] }
  | { ok: false; reason: "no_access_token" };

/**
 * Request-scoped managed competitions (WCA `managed_by_me`).
 * Shared by the organizer home and the header path switcher.
 */
export const getManagedCompetitionsForRequest = cache(
  async (): Promise<ManagedCompetitionsResult> => {
    const headersList = await headers();

    let accessToken = "";
    try {
      const tokenData = await auth.api.getAccessToken({
        body: {
          useAccountCookie: true,
        },
        headers: headersList,
      });
      accessToken = tokenData?.accessToken || "";
    } catch {
      return { ok: false, reason: "no_access_token" };
    }

    if (!accessToken) {
      return { ok: false, reason: "no_access_token" };
    }

    const competitions = await getCompetitionsManagedByUser({
      token: accessToken,
    });
    return { ok: true, competitions };
  },
);
