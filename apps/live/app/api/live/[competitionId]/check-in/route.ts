import { type NextRequest, NextResponse } from "next/server";
import { connection } from "next/server";
import {
  classicWcaLiveResponse,
  competitionNotFoundResponse,
  invalidCompetitionIdResponse,
  isValidCompetitionId,
  liveUpstreamErrorResponse,
} from "@/lib/api-guard";
import { buildLiveCheckInPayload } from "@/lib/build-check-in-payload";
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

    const payload = await buildLiveCheckInPayload(competitionId, meta);
    const data = payload.canManage
      ? payload
      : { ...payload, giveawayPersons: [] };

    // `canManage` depends on the signed-in user, so this must not be shared.
    return NextResponse.json(
      { success: true, data },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (error) {
    return liveUpstreamErrorResponse(error, "Error fetching live check-in");
  }
}
