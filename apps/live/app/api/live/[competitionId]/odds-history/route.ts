import { NextResponse } from "next/server";
import { db } from "@workspace/db";
import {
  competition,
  person,
  result,
  resultAttempts,
} from "@workspace/db/schema";
import { and, asc, eq, gte, inArray } from "drizzle-orm";
import type { HistoricalCompetitorSolves } from "@workspace/shared/odds";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const eventId = searchParams.get("eventId")?.trim() ?? "333";
  const idsParam = searchParams.get("ids")?.trim() ?? "";

  const ids = idsParam
    .split(",")
    .map((s) => s.trim().toUpperCase())
    .filter((s) => /^[0-9]{4}[A-Z]{4}[0-9]{2}$/.test(s))
    .slice(0, 32);

  if (ids.length === 0) {
    return NextResponse.json({ competitors: [] });
  }

  const cutoff = new Date();
  cutoff.setUTCMonth(cutoff.getUTCMonth() - 18);

  const [people, rows] = await Promise.all([
    db
      .select({
        wcaId: person.wcaId,
        name: person.name,
        stateId: person.stateId,
      })
      .from(person)
      .where(inArray(person.wcaId, ids)),
    db
      .select({
        personId: result.personId,
        resultId: result.id,
        endDate: competition.endDate,
        attemptNumber: resultAttempts.attemptNumber,
        value: resultAttempts.value,
      })
      .from(result)
      .innerJoin(competition, eq(result.competitionId, competition.id))
      .innerJoin(resultAttempts, eq(resultAttempts.resultId, result.id))
      .where(
        and(
          inArray(result.personId, ids),
          eq(result.eventId, eventId),
          gte(competition.endDate, cutoff),
        ),
      )
      .orderBy(asc(competition.endDate), asc(resultAttempts.attemptNumber)),
  ]);

  const byPerson = new Map<
    string,
    Map<string, { date: string; solves: number[] }>
  >();

  for (const row of rows) {
    let pMap = byPerson.get(row.personId);
    if (!pMap) {
      pMap = new Map();
      byPerson.set(row.personId, pMap);
    }
    let batch = pMap.get(row.resultId);
    if (!batch) {
      batch = {
        date: row.endDate.toISOString().slice(0, 10),
        solves: [],
      };
      pMap.set(row.resultId, batch);
    }
    batch.solves.push(row.value);
  }

  const infoMap = new Map(people.map((p) => [p.wcaId, p]));
  const competitors: HistoricalCompetitorSolves[] = ids.map((id) => ({
    id,
    name: infoMap.get(id)?.name ?? id,
    stateId: infoMap.get(id)?.stateId ?? null,
    batches: byPerson.get(id) ? Array.from(byPerson.get(id)!.values()) : [],
  }));

  return NextResponse.json({ competitors });
}
