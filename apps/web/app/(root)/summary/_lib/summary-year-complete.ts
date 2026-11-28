import "server-only";

import { db } from "@workspace/db";
import { competition } from "@workspace/db/schema";
import { and, eq, gte, lt, sql, type SQL } from "drizzle-orm";

function yearBoundsUtc(year: number): { start: Date; end: Date } {
  return {
    start: new Date(Date.UTC(year, 0, 1)),
    end: new Date(Date.UTC(year + 1, 0, 1)),
  };
}

function mexicanYearCompetitionsFilter(year: number): SQL {
  const { start, end } = yearBoundsUtc(year);
  return and(
    eq(competition.countryId, "Mexico"),
    eq(competition.cancelled, false),
    gte(competition.startDate, start),
    lt(competition.startDate, end),
  )!;
}

/**
 * True when every non-cancelled Mexican competition starting in `year` has
 * at least one results row, and at least one such competition exists.
 */
export async function areMexicanYearResultsComplete(
  year: number,
): Promise<boolean> {
  const yearFilter = mexicanYearCompetitionsFilter(year);

  const [anyComp] = await db
    .select({ id: competition.id })
    .from(competition)
    .where(yearFilter)
    .limit(1);

  if (!anyComp) return false;

  const [pending] = await db
    .select({ id: competition.id })
    .from(competition)
    .where(
      and(
        yearFilter,
        sql`NOT EXISTS (
          SELECT 1 FROM results r WHERE r.competition_id = ${competition.id}
        )`,
      ),
    )
    .limit(1);

  return pending === undefined;
}

/**
 * Past/current years unlock once Mexican results for that start-year are
 * complete. Future years stay locked.
 */
export async function isSummaryYearPublished(
  year: number,
  now: Date = new Date(),
): Promise<boolean> {
  const currentYear = now.getUTCFullYear();
  if (year > currentYear) return false;
  return areMexicanYearResultsComplete(year);
}

/** Current calendar year's summaries are publicly available. */
export async function isAnnualSummaryPubliclyUnlocked(
  now: Date = new Date(),
): Promise<boolean> {
  return isSummaryYearPublished(now.getUTCFullYear(), now);
}

export async function filterPublishedSummaryYears(
  years: number[],
  now: Date = new Date(),
): Promise<number[]> {
  const flags = await Promise.all(
    years.map(async (year) => ({
      year,
      published: await isSummaryYearPublished(year, now),
    })),
  );
  return flags.filter((row) => row.published).map((row) => row.year);
}
