import "server-only";

import { db, withDbRetry } from "@workspace/db";
import { competition, state } from "@workspace/db/schema";
import { and, asc, desc, eq, sql } from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";

export type InProgressLiveCompetition = {
  id: string;
  name: string;
  logo: string | null;
  stateName: string | null;
  startDate: Date;
  endDate: Date;
  cityName: string | null;
};

const inProgressMexicoWhere = and(
  eq(competition.countryId, "Mexico"),
  sql`
    ${competition.startDate} <= NOW()
    AND ${competition.endDate} + INTERVAL '1 day' >= NOW()
  `,
);

/** Mexican competitions currently in progress (date-window, same as competitions list). */
export async function getInProgressLiveCompetitions(): Promise<
  InProgressLiveCompetition[]
> {
  "use cache";
  cacheLife("hours");
  cacheTag("live-in-progress");

  return withDbRetry(() =>
    db
      .select({
        id: competition.id,
        name: competition.name,
        logo: competition.logo,
        stateName: state.name,
        startDate: competition.startDate,
        endDate: competition.endDate,
        cityName: competition.cityName,
      })
      .from(competition)
      .leftJoin(state, eq(competition.stateId, state.id))
      .where(inProgressMexicoWhere)
      .orderBy(asc(competition.startDate), asc(competition.name)),
  );
}

/** Mexican competitions starting within the next 15 days, soonest first. */
export async function getUpcomingLiveCompetitions(): Promise<
  InProgressLiveCompetition[]
> {
  "use cache";
  cacheLife("hours");
  cacheTag("live-upcoming");

  return db
    .select({
      id: competition.id,
      name: competition.name,
      logo: competition.logo,
      stateName: state.name,
      startDate: competition.startDate,
      endDate: competition.endDate,
      cityName: competition.cityName,
    })
    .from(competition)
    .leftJoin(state, eq(competition.stateId, state.id))
    .where(
      and(
        eq(competition.countryId, "Mexico"),
        sql`
          ${competition.startDate} > NOW()
          AND ${competition.startDate} <= NOW() + INTERVAL '15 days'
        `,
      ),
    )
    .orderBy(asc(competition.startDate), asc(competition.name));
}

/** Mexican competitions that ended within the last 30 days, most recent first. */
export async function getRecentPastLiveCompetitions(): Promise<
  InProgressLiveCompetition[]
> {
  "use cache";
  cacheLife("hours");
  cacheTag("live-recent");

  return db
    .select({
      id: competition.id,
      name: competition.name,
      logo: competition.logo,
      stateName: state.name,
      startDate: competition.startDate,
      endDate: competition.endDate,
      cityName: competition.cityName,
    })
    .from(competition)
    .leftJoin(state, eq(competition.stateId, state.id))
    .where(
      and(
        eq(competition.countryId, "Mexico"),
        sql`
          ${competition.endDate} + INTERVAL '1 day' < NOW()
          AND ${competition.endDate} >= NOW() - INTERVAL '30 days'
        `,
      ),
    )
    .orderBy(desc(competition.endDate), asc(competition.name));
}

/** Count of Mexican competitions currently in progress. */
export async function getInProgressLiveCompetitionsCount(): Promise<number> {
  "use cache";
  cacheLife("hours");
  cacheTag("live-in-progress");

  const [row] = await withDbRetry(() =>
    db
      .select({ count: sql<number>`count(*)::int`.mapWith(Number) })
      .from(competition)
      .where(inProgressMexicoWhere),
  );

  return row?.count ?? 0;
}

/** Logo URL stored for a competition, or null when unknown / missing. */
export async function getLiveCompetitionLogo(
  competitionId: string,
): Promise<string | null> {
  "use cache";
  cacheLife("hours");
  cacheTag("live-competition-logo", `live-competition-logo-${competitionId}`);

  const [row] = await db
    .select({ logo: competition.logo })
    .from(competition)
    .where(eq(competition.id, competitionId))
    .limit(1);

  return row?.logo?.trim() || null;
}
