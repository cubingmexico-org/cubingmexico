import { type NextRequest, NextResponse } from "next/server";
import { connection } from "next/server";
import { reportError } from "@/lib/report-error";
import {
  classicWcaLiveResponse,
  competitionNotFoundResponse,
  invalidCompetitionIdResponse,
  isValidCompetitionId,
} from "@/lib/live/api-guard";
import { buildLiveAssignmentsPayload } from "@/lib/live/build-assignments-payload";
import { LIVE_CACHE_HEADERS } from "@/lib/live/cache-headers";
import { fetchLiveCompetitionMeta } from "@/lib/live/wca";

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

    const data = await buildLiveAssignmentsPayload(competitionId, meta);

    return NextResponse.json(
      { success: true, data },
      { headers: LIVE_CACHE_HEADERS },
    );
  } catch (error) {
    reportError(error);
    return NextResponse.json(
      { success: false, message: "Error fetching live assignments" },
      { status: 502 },
    );
  }
}
