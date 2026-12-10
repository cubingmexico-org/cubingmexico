import { type NextRequest, NextResponse } from "next/server";
import { connection } from "next/server";
import { reportError } from "@workspace/shared/report-error";
import { enrichLiveRoundDetails } from "@/lib/enrich";
import { isCompetitionFinished } from "@workspace/shared/competition-status";
import {
  ROUND_DETAILS_FINISHED_FRESH_MS,
  fetchLiveRoundDetailsCached,
  finishedFreshMs,
} from "@/lib/round-details-cache";
import { loadSameDayRecordContext } from "@/lib/same-day-context";
import { fetchLiveCompetitionMeta, fetchLiveRoundDetails } from "@/lib/wca";
import {
  officialLiveUrl,
  usesClassicWcaLive,
} from "@workspace/shared/live-urls";

const CACHE_HEADERS = {
  "Cache-Control": "public, s-maxage=10, stale-while-revalidate=20",
};

type RouteContext = {
  params: Promise<{ competitionId: string; roundId: string }>;
};

export async function GET(
  _request: NextRequest,
  context: RouteContext,
): Promise<NextResponse> {
  await connection();

  const { competitionId, roundId } = await context.params;
  if (
    !competitionId ||
    competitionId.length > 64 ||
    !roundId ||
    roundId.length > 64
  ) {
    return NextResponse.json(
      { success: false, message: "Invalid competition or round id" },
      { status: 400 },
    );
  }

  try {
    const meta = await fetchLiveCompetitionMeta(competitionId);

    if (!meta) {
      return NextResponse.json(
        { success: false, message: "Competition not found" },
        { status: 404 },
      );
    }

    if (usesClassicWcaLive(meta.scoretakingSoftware)) {
      return NextResponse.json(
        {
          success: false,
          code: "wca_live",
          message:
            "This competition uses classic WCA Live; Cubing México live requires ILR",
          data: {
            officialLiveUrl: officialLiveUrl(
              competitionId,
              meta.scoretakingSoftware,
            ),
          },
        },
        { status: 422, headers: CACHE_HEADERS },
      );
    }

    // Finished competitions no longer change: reuse the cached round for a while.
    const round = isCompetitionFinished(meta.endDate)
      ? await fetchLiveRoundDetailsCached(
          competitionId,
          roundId,
          Date.now,
          ROUND_DETAILS_FINISHED_FRESH_MS,
        )
      : await fetchLiveRoundDetails(competitionId, roundId);

    if (!round) {
      return NextResponse.json(
        { success: false, message: "Round not found" },
        { status: 404 },
      );
    }

    const enriched = await enrichLiveRoundDetails(round, {
      competitionName: meta.name,
      scoretakingSoftware: meta.scoretakingSoftware,
      sameDay: await loadSameDayRecordContext(
        competitionId,
        finishedFreshMs(meta.endDate),
      ),
      competitionId,
    });

    return NextResponse.json(
      {
        success: true,
        data: {
          ...enriched,
          officialLiveUrl: officialLiveUrl(
            competitionId,
            meta.scoretakingSoftware,
          ),
        },
      },
      { headers: CACHE_HEADERS },
    );
  } catch (error) {
    reportError(error);
    return NextResponse.json(
      { success: false, message: "Error fetching live round" },
      { status: 502 },
    );
  }
}
