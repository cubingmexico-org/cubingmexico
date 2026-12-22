import { db } from "@workspace/db";
import {
  competition,
  person,
  rankingSnapshot,
  result,
  resultAttempts,
} from "@workspace/db/schema";
import { and, asc, desc, eq, gte, inArray, lte, sql } from "drizzle-orm";
import type { HistoricalCompetitorSolves } from "@workspace/shared/odds";
import { dateRangeBounds, type OddsDateRange } from "@/lib/odds-date-range";

/**
 * Fetch dated solve batches for a set of WCA IDs in a single event.
 *
 * By default uses the last `months` months. When `range` is given, competitions
 * are filtered by their end date within the inclusive range instead.
 */
export async function getCompetitorSolveBatches(
  wcaIds: ReadonlyArray<string>,
  eventId: string,
  months = 24,
  range?: OddsDateRange,
): Promise<HistoricalCompetitorSolves[]> {
  const uniqueIds = Array.from(new Set(wcaIds.filter(Boolean))).slice(0, 64);
  if (uniqueIds.length === 0) return [];

  const hasRange = Boolean(range?.startDate || range?.endDate);
  const bounds = hasRange
    ? dateRangeBounds(range!)
    : (() => {
        const cutoff = new Date();
        cutoff.setUTCMonth(cutoff.getUTCMonth() - months);
        return { start: cutoff, end: undefined };
      })();

  const dateConditions = [
    bounds.start ? gte(competition.endDate, bounds.start) : undefined,
    bounds.end ? lte(competition.endDate, bounds.end) : undefined,
  ].filter((c): c is NonNullable<typeof c> => c !== undefined);

  const [people, rows] = await Promise.all([
    db
      .select({
        wcaId: person.wcaId,
        name: person.name,
        stateId: person.stateId,
      })
      .from(person)
      .where(inArray(person.wcaId, uniqueIds)),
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
          inArray(result.personId, uniqueIds),
          eq(result.eventId, eventId),
          ...dateConditions,
        ),
      )
      .orderBy(asc(competition.endDate), asc(resultAttempts.attemptNumber)),
  ]);

  const byPerson = new Map<
    string,
    Map<string, { date: string; solves: number[] }>
  >();

  for (const row of rows) {
    let personMap = byPerson.get(row.personId);
    if (!personMap) {
      personMap = new Map();
      byPerson.set(row.personId, personMap);
    }
    let batch = personMap.get(row.resultId);
    if (!batch) {
      batch = {
        date: row.endDate.toISOString().slice(0, 10),
        solves: [],
      };
      personMap.set(row.resultId, batch);
    }
    batch.solves.push(row.value);
  }

  const personInfo = new Map(people.map((p) => [p.wcaId, p]));

  return uniqueIds.map((id) => {
    const info = personInfo.get(id);
    const batches = byPerson.get(id)
      ? Array.from(byPerson.get(id)!.values())
      : [];
    return {
      id,
      name: info?.name ?? id,
      stateId: info?.stateId ?? null,
      batches,
    };
  });
}

export interface RankDeltaMap {
  /**
   * personId -> national rank change (previous - current; positive = improved).
   * `null` means the person is new to the ranking since the previous snapshot.
   */
  national: Record<string, number | null>;
  /** personId -> state rank change (previous - current; positive = improved) */
  state: Record<string, number | null>;
  hasHistory: boolean;
}

/**
 * Compare the two most recent snapshot dates for an event/rankType to compute rank-change deltas.
 */
export async function getRankingDeltas(
  eventId: string,
  rankType: "single" | "average" | "kinch",
  scope: "official" | "all" = "official",
): Promise<RankDeltaMap> {
  try {
    const recentDates = await db
      .selectDistinct({ snapshotDate: rankingSnapshot.snapshotDate })
      .from(rankingSnapshot)
      .where(
        and(
          eq(rankingSnapshot.eventId, eventId),
          eq(rankingSnapshot.rankType, rankType),
          eq(rankingSnapshot.scope, scope),
        ),
      )
      .orderBy(desc(rankingSnapshot.snapshotDate))
      .limit(2);

    if (recentDates.length < 2) {
      return { national: {}, state: {}, hasHistory: false };
    }

    const [latestDate, prevDate] = [
      recentDates[0]!.snapshotDate,
      recentDates[1]!.snapshotDate,
    ];

    const rows = await db
      .select({
        snapshotDate: rankingSnapshot.snapshotDate,
        personId: rankingSnapshot.personId,
        nationalRank: rankingSnapshot.nationalRank,
        stateRank: rankingSnapshot.stateRank,
      })
      .from(rankingSnapshot)
      .where(
        and(
          eq(rankingSnapshot.eventId, eventId),
          eq(rankingSnapshot.rankType, rankType),
          eq(rankingSnapshot.scope, scope),
          inArray(rankingSnapshot.snapshotDate, [latestDate, prevDate]),
        ),
      );

    const latest = new Map<string, { nr: number; sr: number | null }>();
    const prev = new Map<string, { nr: number; sr: number | null }>();

    for (const r of rows) {
      const target = r.snapshotDate === latestDate ? latest : prev;
      target.set(r.personId, { nr: r.nationalRank, sr: r.stateRank });
    }

    const national: Record<string, number | null> = {};
    const state: Record<string, number | null> = {};

    for (const [personId, cur] of latest.entries()) {
      const old = prev.get(personId);
      if (!old) {
        national[personId] = null;
        state[personId] = null;
      } else {
        national[personId] = old.nr - cur.nr;
        state[personId] =
          old.sr != null && cur.sr != null ? old.sr - cur.sr : null;
      }
    }

    return { national, state, hasHistory: true };
  } catch (err) {
    console.error("[getRankingDeltas] Failed to query ranking_snapshots:", err);
    return { national: {}, state: {}, hasHistory: false };
  }
}

/**
 * Fetch a person's historical National & State rank progression for an event/rankType.
 */
export async function getPersonRankingHistory(
  personId: string,
  eventId: string,
  rankType: "single" | "average" | "kinch",
  scope: "official" | "all" = "official",
) {
  try {
    return await db
      .select({
        date: sql<string>`to_char(${rankingSnapshot.snapshotDate}, 'YYYY-MM-DD')`,
        nationalRank: rankingSnapshot.nationalRank,
        stateRank: rankingSnapshot.stateRank,
        value: rankingSnapshot.value,
      })
      .from(rankingSnapshot)
      .where(
        and(
          eq(rankingSnapshot.personId, personId),
          eq(rankingSnapshot.eventId, eventId),
          eq(rankingSnapshot.rankType, rankType),
          eq(rankingSnapshot.scope, scope),
        ),
      )
      .orderBy(asc(rankingSnapshot.snapshotDate));
  } catch (err) {
    console.error(
      "[getPersonRankingHistory] Failed to query ranking_snapshots:",
      err,
    );
    return [];
  }
}
