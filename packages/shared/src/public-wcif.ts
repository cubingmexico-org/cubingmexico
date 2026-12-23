import { cacheLife, cacheTag } from "next/cache";
import { wcaFetch } from "@workspace/wca";

/**
 * WCA public WCIF (schedule with activity times). Must run inside a
 * `"use cache"` scope. Throws on 404 and other unexpected failures so a
 * missing WCIF is never cached as a success. Rate limits and upstream outages
 * soft-fail briefly.
 */
export async function loadPublicWcif(
  competitionId: string,
  fetcher: (path: string) => Promise<Response> = wcaFetch,
): Promise<unknown | null> {
  cacheTag(`wca-wcif-public-${competitionId}`);

  let response: Response;
  try {
    response = await fetcher(
      `/api/v0/competitions/${competitionId}/wcif/public`,
    );
  } catch {
    cacheLife("minutes");
    return null;
  }

  if (response.status === 429 || response.status >= 500) {
    cacheLife("minutes");
    return null;
  }

  if (!response.ok) {
    throw new Error(
      `Failed to fetch WCIF for ${competitionId}: ${response.status} ${response.statusText}`,
    );
  }

  cacheLife("hours");
  return response.json();
}
