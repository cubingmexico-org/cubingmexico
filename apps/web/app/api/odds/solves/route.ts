import { NextResponse } from "next/server";
import { getCompetitorSolveBatches } from "@/lib/odds-queries";
import { parseDateParam } from "@/lib/odds-date-range";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const eventId = searchParams.get("eventId")?.trim() ?? "333";
  const idsParam = searchParams.get("ids")?.trim() ?? "";
  const monthsParam = Number(searchParams.get("months") ?? "24");
  const months = Number.isFinite(monthsParam)
    ? Math.max(3, Math.min(60, Math.round(monthsParam)))
    : 24;
  const range = {
    startDate: parseDateParam(searchParams.get("startDate")),
    endDate: parseDateParam(searchParams.get("endDate")),
  };

  const ids = idsParam
    .split(",")
    .map((s) => s.trim().toUpperCase())
    .filter((s) => /^[0-9]{4}[A-Z]{4}[0-9]{2}$/.test(s))
    .slice(0, 32);

  if (ids.length === 0) {
    return NextResponse.json({ competitors: [] });
  }

  const competitors = await getCompetitorSolveBatches(
    ids,
    eventId,
    months,
    range,
  );
  return NextResponse.json({ competitors });
}
