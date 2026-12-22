import { NextResponse } from "next/server";
import {
  getCompetitorSolveBatches,
  getPersonRankingHistory,
} from "@/lib/odds-queries";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const personId = searchParams.get("personId")?.trim().toUpperCase() ?? "";
  const eventId = searchParams.get("eventId")?.trim() ?? "333";
  const rankTypeParam = searchParams.get("rankType")?.trim() ?? "average";
  const rankType =
    rankTypeParam === "single" || rankTypeParam === "kinch"
      ? rankTypeParam
      : "average";

  if (!/^[0-9]{4}[A-Z]{4}[0-9]{2}$/.test(personId)) {
    return NextResponse.json({ history: [], solves: [] });
  }

  const [history, batches] = await Promise.all([
    getPersonRankingHistory(personId, eventId, rankType),
    eventId === "kinch"
      ? Promise.resolve([])
      : getCompetitorSolveBatches([personId], eventId, 36),
  ]);

  const solves =
    batches[0]?.batches.flatMap((b) => [...b.solves]).filter((v) => v > 0) ??
    [];

  return NextResponse.json({ history, solves });
}
