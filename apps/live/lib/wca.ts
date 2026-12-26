import "server-only";

import { wcaFetch } from "@workspace/wca";
import { parseScoretakingSoftware } from "@workspace/shared/live-urls";
import type {
  LiveCompetitionMeta,
  LiveRoundDetails,
  LiveRoundsResponse,
} from "./types";
import { WcaLiveError } from "./wca-errors";

export type { LiveCompetitionMeta };
export { isRateLimitError, WcaLiveError } from "./wca-errors";

/** After a 429, skip WCA for a short window so retries do not stampede the limit. */
export const WCA_RATE_LIMIT_COOLDOWN_MS = 8_000;

let cooldownUntil = 0;

export function noteWcaRateLimit(now: number = Date.now()): void {
  cooldownUntil = Math.max(cooldownUntil, now + WCA_RATE_LIMIT_COOLDOWN_MS);
}

export function isWcaCoolingDown(now: number = Date.now()): boolean {
  return now < cooldownUntil;
}

/** Test helper. */
export function clearWcaCooldown(): void {
  cooldownUntil = 0;
}

async function liveWcaFetch(
  path: string,
  init: { cache: RequestCache } = { cache: "no-store" },
): Promise<Response> {
  if (isWcaCoolingDown()) {
    return new Response(null, { status: 429, statusText: "Too Many Requests" });
  }
  const response = await wcaFetch(path, init);
  if (response.status === 429) {
    noteWcaRateLimit();
  }
  return response;
}

export { liveWcaFetch };

export async function fetchLiveCompetitionMeta(
  competitionId: string,
): Promise<LiveCompetitionMeta | null> {
  const response = await liveWcaFetch(`/api/v0/competitions/${competitionId}`, {
    cache: "no-store",
  });

  if (response.status === 404) {
    return null;
  }

  if (!response.ok) {
    throw new WcaLiveError(
      `Failed to fetch competition ${competitionId}: ${response.status}`,
      response.status,
    );
  }

  const data = (await response.json()) as {
    id: string;
    name: string;
    scoretaking_software?: unknown;
    start_date?: string;
    end_date?: string;
    city?: string;
    venue?: string;
    registration_open?: string | null;
    registration_close?: string | null;
    on_the_spot_registration?: boolean | null;
    cancelled_at?: string | null;
    use_wca_registration?: boolean | null;
    "registration_full?"?: boolean | null;
  };

  return {
    id: data.id,
    name: data.name,
    scoretakingSoftware: parseScoretakingSoftware(data.scoretaking_software),
    startDate: data.start_date ?? null,
    endDate: data.end_date ?? null,
    city: data.city ?? null,
    venue: data.venue ?? null,
    registrationOpen: data.registration_open ?? null,
    registrationClose: data.registration_close ?? null,
    onTheSpotRegistration: data.on_the_spot_registration === true,
    registrationFull: data["registration_full?"] === true,
    cancelledAt: data.cancelled_at ?? null,
    useWcaRegistration: data.use_wca_registration !== false,
  };
}

/** WCA returns these when ILR live data is missing or not public yet. */
function isLiveUnavailable(status: number): boolean {
  return status === 401 || status === 403 || status === 404;
}

export async function fetchLiveRounds(
  competitionId: string,
): Promise<LiveRoundsResponse> {
  const response = await liveWcaFetch(
    `/api/v1/competitions/${competitionId}/live/rounds`,
    { cache: "no-store" },
  );

  if (isLiveUnavailable(response.status)) {
    return { rounds: [] };
  }

  if (!response.ok) {
    throw new WcaLiveError(
      `Failed to fetch live rounds for ${competitionId}: ${response.status}`,
      response.status,
    );
  }

  return response.json() as Promise<LiveRoundsResponse>;
}

export async function fetchLiveRoundDetails(
  competitionId: string,
  roundId: string,
): Promise<LiveRoundDetails | null> {
  const response = await liveWcaFetch(
    `/api/v1/competitions/${competitionId}/live/rounds/${encodeURIComponent(roundId)}`,
    { cache: "no-store" },
  );

  if (isLiveUnavailable(response.status)) {
    return null;
  }

  if (!response.ok) {
    throw new WcaLiveError(
      `Failed to fetch live round ${roundId} for ${competitionId}: ${response.status}`,
      response.status,
    );
  }

  return response.json() as Promise<LiveRoundDetails>;
}
