import "server-only";

import { db } from "@workspace/db";
import { group, groupMembership, person, team } from "@workspace/db/schema";
import { and, asc, eq } from "drizzle-orm";

export type PersonAffiliations = {
  /** State team the person belongs to (their state's team), when it applies. */
  team: {
    stateId: string;
    name: string;
    image: string | null;
    icon: string | null;
  } | null;
  communities: {
    id: string;
    name: string;
    image: string | null;
    icon: string | null;
  }[];
};

/**
 * Team and communities of a person, from the main site's data. Only people with a
 * WCA ID can belong to them, and people hidden from rosters are left out.
 */
export async function getPersonAffiliations(
  wcaId: string,
): Promise<PersonAffiliations> {
  const [teamRows, communities] = await Promise.all([
    db
      .select({
        stateId: team.stateId,
        name: team.name,
        image: team.image,
        icon: team.icon,
      })
      .from(person)
      .innerJoin(team, eq(team.stateId, person.stateId))
      .where(
        and(
          eq(person.wcaId, wcaId),
          eq(person.hideFromRoster, false),
          eq(team.isActive, true),
        ),
      )
      .limit(1),
    db
      .select({
        id: group.id,
        name: group.name,
        image: group.image,
        icon: group.icon,
      })
      .from(groupMembership)
      .innerJoin(group, eq(groupMembership.groupId, group.id))
      .where(
        and(
          eq(groupMembership.personId, wcaId),
          eq(groupMembership.hideFromRoster, false),
          eq(group.kind, "community"),
          eq(group.isActive, true),
        ),
      )
      .orderBy(asc(group.name)),
  ]);

  return { team: teamRows[0] ?? null, communities };
}
