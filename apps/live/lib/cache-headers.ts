import { isCompetitionFinished } from "@workspace/shared/competition-status";

export const LIVE_CACHE_HEADERS = {
  "Cache-Control": "public, s-maxage=10, stale-while-revalidate=20",
};

/** Results of a finished competition no longer change, so cache them much longer. */
const FINISHED_CACHE_HEADERS = {
  "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400",
};

export function liveCacheHeaders(meta: { endDate: string | null }) {
  return isCompetitionFinished(meta.endDate)
    ? FINISHED_CACHE_HEADERS
    : LIVE_CACHE_HEADERS;
}
