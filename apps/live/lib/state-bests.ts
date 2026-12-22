import "server-only";

import { db } from "@workspace/db";
import { person, rankAverage, rankSingle } from "@workspace/db/schema";
import { and, eq, gt, inArray, sql } from "drizzle-orm";
import { SINGLE_EVENTS } from "@workspace/shared/events";
import type { StateBestMap } from "./state-records";

function toBestMap(
  rows: { stateId: string | null; best: number | null }[],
): StateBestMap {
  const map: StateBestMap = new Map();
  for (const row of rows) {
    if (row.stateId != null && row.best != null && row.best > 0) {
      map.set(row.stateId, row.best);
    }
  }
  return map;
}

async function queryStateSingleBests(
  eventId: string,
  stateIds: string[],
): Promise<StateBestMap> {
  const unique = [...new Set(stateIds.filter(Boolean))];
  if (unique.length === 0) return new Map();

  const rows = await db
    .select({
      stateId: person.stateId,
      best: sql<number>`min(${rankSingle.best})`,
    })
    .from(rankSingle)
    .innerJoin(person, eq(rankSingle.personId, person.wcaId))
    .where(
      and(
        eq(rankSingle.eventId, eventId),
        gt(rankSingle.best, 0),
        inArray(person.stateId, unique),
      ),
    )
    .groupBy(person.stateId);

  return toBestMap(rows);
}

async function queryStateAverageBests(
  eventId: string,
  stateIds: string[],
): Promise<StateBestMap> {
  if ((SINGLE_EVENTS as readonly string[]).includes(eventId)) {
    return new Map();
  }

  const unique = [...new Set(stateIds.filter(Boolean))];
  if (unique.length === 0) return new Map();

  const rows = await db
    .select({
      stateId: person.stateId,
      best: sql<number>`min(${rankAverage.best})`,
    })
    .from(rankAverage)
    .innerJoin(person, eq(rankAverage.personId, person.wcaId))
    .where(
      and(
        eq(rankAverage.eventId, eventId),
        gt(rankAverage.best, 0),
        inArray(person.stateId, unique),
      ),
    )
    .groupBy(person.stateId);

  return toBestMap(rows);
}

/**
 * State bests come from the ranking tables, which only change when rankings are
 * imported, but the query is slow and runs for every round of every request.
 */
const STATE_BESTS_TTL_MS = 5 * 60_000;
const stateBestsCache = new Map<
  string,
  { promise: Promise<StateBestMap>; at: number }
>();

function cachedBests(
  kind: "single" | "average",
  eventId: string,
  stateIds: string[],
  query: (eventId: string, stateIds: string[]) => Promise<StateBestMap>,
): Promise<StateBestMap> {
  const unique = [...new Set(stateIds.filter(Boolean))].sort();
  const key = `${kind}/${eventId}/${unique.join(",")}`;
  const now = Date.now();
  const cached = stateBestsCache.get(key);
  if (cached && now - cached.at < STATE_BESTS_TTL_MS) return cached.promise;

  const promise = query(eventId, unique);
  stateBestsCache.set(key, { promise, at: now });
  // Never keep a failure around.
  promise.catch(() => {
    if (stateBestsCache.get(key)?.promise === promise) {
      stateBestsCache.delete(key);
    }
  });
  if (stateBestsCache.size > 500) {
    for (const [k, v] of stateBestsCache) {
      if (now - v.at >= STATE_BESTS_TTL_MS) stateBestsCache.delete(k);
    }
  }
  return promise;
}

export function getStateSingleBests(
  eventId: string,
  stateIds: string[],
): Promise<StateBestMap> {
  return cachedBests("single", eventId, stateIds, queryStateSingleBests);
}

export function getStateAverageBests(
  eventId: string,
  stateIds: string[],
): Promise<StateBestMap> {
  return cachedBests("average", eventId, stateIds, queryStateAverageBests);
}

async function queryFemaleStateSingleBests(
  eventId: string,
  stateIds: string[],
): Promise<StateBestMap> {
  const unique = [...new Set(stateIds.filter(Boolean))];
  if (unique.length === 0) return new Map();

  const rows = await db
    .select({
      stateId: person.stateId,
      best: sql<number>`min(${rankSingle.best})`,
    })
    .from(rankSingle)
    .innerJoin(person, eq(rankSingle.personId, person.wcaId))
    .where(
      and(
        eq(rankSingle.eventId, eventId),
        gt(rankSingle.best, 0),
        eq(person.gender, "f"),
        inArray(person.stateId, unique),
      ),
    )
    .groupBy(person.stateId);

  return toBestMap(rows);
}

async function queryFemaleStateAverageBests(
  eventId: string,
  stateIds: string[],
): Promise<StateBestMap> {
  if ((SINGLE_EVENTS as readonly string[]).includes(eventId)) {
    return new Map();
  }

  const unique = [...new Set(stateIds.filter(Boolean))];
  if (unique.length === 0) return new Map();

  const rows = await db
    .select({
      stateId: person.stateId,
      best: sql<number>`min(${rankAverage.best})`,
    })
    .from(rankAverage)
    .innerJoin(person, eq(rankAverage.personId, person.wcaId))
    .where(
      and(
        eq(rankAverage.eventId, eventId),
        gt(rankAverage.best, 0),
        eq(person.gender, "f"),
        inArray(person.stateId, unique),
      ),
    )
    .groupBy(person.stateId);

  return toBestMap(rows);
}

const femaleNationalBestsCache = new Map<
  string,
  { promise: Promise<number | null>; at: number }
>();

function cachedNationalBest(
  kind: "single" | "average",
  eventId: string,
  query: (eventId: string) => Promise<number | null>,
): Promise<number | null> {
  const key = `f-nat/${kind}/${eventId}`;
  const now = Date.now();
  const cached = femaleNationalBestsCache.get(key);
  if (cached && now - cached.at < STATE_BESTS_TTL_MS) return cached.promise;

  const promise = query(eventId);
  femaleNationalBestsCache.set(key, { promise, at: now });
  promise.catch(() => {
    if (femaleNationalBestsCache.get(key)?.promise === promise) {
      femaleNationalBestsCache.delete(key);
    }
  });
  return promise;
}

async function queryFemaleNationalSingleBest(
  eventId: string,
): Promise<number | null> {
  const [row] = await db
    .select({ best: sql<number | null>`min(${rankSingle.best})` })
    .from(rankSingle)
    .innerJoin(person, eq(rankSingle.personId, person.wcaId))
    .where(
      and(
        eq(rankSingle.eventId, eventId),
        gt(rankSingle.best, 0),
        eq(person.gender, "f"),
      ),
    );
  return row?.best != null && row.best > 0 ? row.best : null;
}

async function queryFemaleNationalAverageBest(
  eventId: string,
): Promise<number | null> {
  if ((SINGLE_EVENTS as readonly string[]).includes(eventId)) {
    return null;
  }
  const [row] = await db
    .select({ best: sql<number | null>`min(${rankAverage.best})` })
    .from(rankAverage)
    .innerJoin(person, eq(rankAverage.personId, person.wcaId))
    .where(
      and(
        eq(rankAverage.eventId, eventId),
        gt(rankAverage.best, 0),
        eq(person.gender, "f"),
      ),
    );
  return row?.best != null && row.best > 0 ? row.best : null;
}

export function getFemaleStateSingleBests(
  eventId: string,
  stateIds: string[],
): Promise<StateBestMap> {
  return cachedBests("single", `f:${eventId}`, stateIds, (_key, ids) =>
    queryFemaleStateSingleBests(eventId, ids),
  );
}

export function getFemaleStateAverageBests(
  eventId: string,
  stateIds: string[],
): Promise<StateBestMap> {
  return cachedBests("average", `f:${eventId}`, stateIds, (_key, ids) =>
    queryFemaleStateAverageBests(eventId, ids),
  );
}

export function getFemaleNationalSingleBest(
  eventId: string,
): Promise<number | null> {
  return cachedNationalBest("single", eventId, queryFemaleNationalSingleBest);
}

export function getFemaleNationalAverageBest(
  eventId: string,
): Promise<number | null> {
  return cachedNationalBest("average", eventId, queryFemaleNationalAverageBest);
}
