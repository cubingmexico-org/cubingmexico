import { NextResponse } from "next/server";
import { reportError } from "@workspace/shared/report-error";
import { LIVE_CACHE_HEADERS } from "./cache-headers";
import type { LiveCompetitionMeta } from "./types";
import { isRateLimitError } from "./wca-errors";
import {
  officialLiveUrl,
  usesClassicWcaLive,
} from "@workspace/shared/live-urls";

export function invalidCompetitionIdResponse() {
  return NextResponse.json(
    { success: false, message: "Invalid competition id" },
    { status: 400 },
  );
}

export function competitionNotFoundResponse() {
  return NextResponse.json(
    { success: false, message: "Competition not found" },
    { status: 404 },
  );
}

export function classicWcaLiveResponse(
  competitionId: string,
  meta: LiveCompetitionMeta,
) {
  if (!usesClassicWcaLive(meta.scoretakingSoftware)) return null;

  return NextResponse.json(
    {
      success: false,
      code: "wca_live",
      message:
        "This competition uses classic WCA Live; Cubing México live requires ILR",
      data: {
        competition: meta,
        officialLiveUrl: officialLiveUrl(
          competitionId,
          meta.scoretakingSoftware,
        ),
      },
    },
    { status: 422, headers: LIVE_CACHE_HEADERS },
  );
}

export function isValidCompetitionId(competitionId: string): boolean {
  return Boolean(competitionId) && competitionId.length <= 64;
}

/** 429s are expected under WCA load; other failures still go to Sentry. */
export function liveUpstreamErrorResponse(
  error: unknown,
  message: string,
): NextResponse {
  if (isRateLimitError(error)) {
    return NextResponse.json(
      { success: false, message: "WCA rate limited" },
      { status: 429 },
    );
  }
  reportError(error);
  return NextResponse.json({ success: false, message }, { status: 502 });
}
