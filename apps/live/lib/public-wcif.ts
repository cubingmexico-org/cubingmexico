import "server-only";

import { cacheLife, cacheTag } from "next/cache";
import { wcaFetch } from "@workspace/wca";

/**
 * WCA public WCIF (schedule with activity times). Throws on any failure,
 * including 404, so a missing or transient WCIF is never cached.
 */
export async function getPublicWcif(competitionId: string): Promise<unknown> {
  "use cache";
  cacheTag(`wca-wcif-public-${competitionId}`);

  const response = await wcaFetch(
    `/api/v0/competitions/${competitionId}/wcif/public`,
  );

  if (!response.ok) {
    throw new Error(
      `Failed to fetch WCIF for ${competitionId}: ${response.status} ${response.statusText}`,
    );
  }

  cacheLife("hours");
  return response.json();
}
