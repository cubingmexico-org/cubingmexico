import "server-only";

import { db } from "@workspace/db";
import { competition, state } from "@workspace/db/schema";
import { and, asc, eq, gt, sql } from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";
import { getPublicWcif } from "@/app/(root)/competitions/[id]/_lib/queries";
import { personIsRegisteredCompeting } from "./upcoming-registration";

export type PersonUpcomingCompetition = {
  id: string;
  name: string;
  logo: string | null;
  stateId: string | null;
  stateName: string | null;
  cityName: string;
  startDate: Date;
  endDate: Date;
};

async function getUpcomingMexicoCompetitions(): Promise<
  PersonUpcomingCompetition[]
> {
  "use cache";
  cacheLife("hours");
  cacheTag("competitions");

  return db
    .select({
      id: competition.id,
      name: competition.name,
      logo: competition.logo,
      stateId: competition.stateId,
      stateName: state.name,
      cityName: competition.cityName,
      startDate: competition.startDate,
      endDate: competition.endDate,
    })
    .from(competition)
    .leftJoin(state, eq(competition.stateId, state.id))
    .where(
      and(
        eq(competition.countryId, "Mexico"),
        gt(competition.startDate, sql`NOW()`),
        eq(competition.cancelled, false),
      ),
    )
    .orderBy(asc(competition.startDate));
}

async function tryPublicWcif(competitionId: string): Promise<{
  persons?: Parameters<typeof personIsRegisteredCompeting>[0];
} | null> {
  try {
    return (await getPublicWcif(competitionId)) as {
      persons?: Parameters<typeof personIsRegisteredCompeting>[0];
    };
  } catch {
    return null;
  }
}

/**
 * Upcoming Mexico competitions where the person has an accepted competing
 * registration in the public WCIF.
 */
export async function getPersonUpcomingCompetitions(
  wcaId: string,
): Promise<PersonUpcomingCompetition[]> {
  "use cache";
  cacheLife("hours");
  cacheTag(`person-upcoming-competitions-${wcaId}`);
  cacheTag("competitions");

  const upcoming = await getUpcomingMexicoCompetitions();
  if (upcoming.length === 0) return [];

  const matched: PersonUpcomingCompetition[] = [];

  // Sequential batches keep WCA load predictable; each WCIF is cached hourly.
  const batchSize = 5;
  for (let i = 0; i < upcoming.length; i += batchSize) {
    const batch = upcoming.slice(i, i + batchSize);
    const results = await Promise.all(
      batch.map(async (comp) => {
        const wcif = await tryPublicWcif(comp.id);
        if (!wcif) return null;
        return personIsRegisteredCompeting(wcif.persons, wcaId) ? comp : null;
      }),
    );
    for (const comp of results) {
      if (comp) matched.push(comp);
    }
  }

  return matched;
}

export async function hasPersonUpcomingCompetitions(
  wcaId: string,
): Promise<boolean> {
  const comps = await getPersonUpcomingCompetitions(wcaId);
  return comps.length > 0;
}
