import { type NextRequest, NextResponse } from "next/server";
import { connection } from "next/server";
import { reportError } from "@workspace/shared/report-error";
import {
  classicWcaLiveResponse,
  competitionNotFoundResponse,
  invalidCompetitionIdResponse,
  isValidCompetitionId,
} from "@/lib/api-guard";
import { buildLiveRecordsPayload } from "@/lib/build-records-payload";
import { liveCacheHeaders } from "@/lib/cache-headers";
import { fetchLiveCompetitionMeta } from "@/lib/wca";

type RouteContext = {
  params: Promise<{ competitionId: string }>;
};

export async function GET(
  _request: NextRequest,
  context: RouteContext,
): Promise<NextResponse> {
  await connection();

  const { competitionId } = await context.params;
  if (!isValidCompetitionId(competitionId)) {
    return invalidCompetitionIdResponse();
  }

  try {
    const meta = await fetchLiveCompetitionMeta(competitionId);

    if (!meta) {
      return competitionNotFoundResponse();
    }

    const classic = classicWcaLiveResponse(competitionId, meta);
    if (classic) return classic;

    const data = await buildLiveRecordsPayload(competitionId, meta);

    return NextResponse.json(
      { success: true, data },
      { headers: liveCacheHeaders(meta) },
    );
  } catch (error) {
    reportError(error);
    return NextResponse.json(
      { success: false, message: "Error fetching live records" },
      { status: 502 },
    );
  }
}
