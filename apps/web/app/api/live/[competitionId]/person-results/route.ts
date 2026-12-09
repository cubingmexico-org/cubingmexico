import { type NextRequest, NextResponse } from "next/server";
import { connection } from "next/server";
import { reportError } from "@/lib/report-error";
import {
  classicWcaLiveResponse,
  competitionNotFoundResponse,
  invalidCompetitionIdResponse,
  isValidCompetitionId,
} from "@/lib/live/api-guard";
import { buildLivePersonResultsPayload } from "@/lib/live/build-person-results-payload";
import { LIVE_CACHE_HEADERS } from "@/lib/live/cache-headers";
import { fetchLiveCompetitionMeta } from "@/lib/live/wca";

type RouteContext = {
  params: Promise<{ competitionId: string }>;
};

export async function GET(
  request: NextRequest,
  context: RouteContext,
): Promise<NextResponse> {
  await connection();

  const { competitionId } = await context.params;
  if (!isValidCompetitionId(competitionId)) {
    return invalidCompetitionIdResponse();
  }

  const wcaId = request.nextUrl.searchParams.get("wcaId");
  const registrantRaw = request.nextUrl.searchParams.get("registrantId");
  const registrantId =
    registrantRaw != null && registrantRaw !== ""
      ? Number(registrantRaw)
      : null;

  if (
    registrantRaw != null &&
    registrantRaw !== "" &&
    (!Number.isFinite(registrantId) || registrantId! <= 0)
  ) {
    return NextResponse.json(
      { success: false, message: "Invalid registrantId" },
      { status: 400 },
    );
  }

  try {
    const meta = await fetchLiveCompetitionMeta(competitionId);

    if (!meta) {
      return competitionNotFoundResponse();
    }

    const classic = classicWcaLiveResponse(competitionId, meta);
    if (classic) return classic;

    const data = await buildLivePersonResultsPayload(competitionId, meta, {
      wcaId,
      registrantId,
    });

    return NextResponse.json(
      { success: true, data },
      { headers: LIVE_CACHE_HEADERS },
    );
  } catch (error) {
    reportError(error);
    return NextResponse.json(
      { success: false, message: "Error fetching person results" },
      { status: 502 },
    );
  }
}
