import "server-only";

import { db } from "@workspace/db";
import {
  group,
  groupMembership,
  person,
  personStateOverride,
  state,
  team,
} from "@workspace/db/schema";
import { and, asc, eq, inArray } from "drizzle-orm";

export type PersonState = {
  stateId: string | null;
  stateName: string | null;
  gender?: string | null;
};

/** State (and gender) of each WCA ID with a `persons` row. */
export async function getPersonStateMap(
  wcaIds: readonly string[],
): Promise<Map<string, PersonState>> {
  const unique = [...new Set(wcaIds.filter(Boolean))];
  if (unique.length === 0) return new Map();

  const rows = await db
    .select({
      wcaId: person.wcaId,
      stateId: person.stateId,
      stateName: state.name,
      gender: person.gender,
    })
    .from(person)
    .leftJoin(state, eq(person.stateId, state.id))
    .where(inArray(person.wcaId, unique));

  return new Map(
    rows.map((row) => [
      row.wcaId,
      { stateId: row.stateId, stateName: row.stateName, gender: row.gender },
    ]),
  );
}

export type PersonStateOverrideLookup = PersonState & {
  /** WCA ID stored on the override (null until the person is seen with one). */
  wcaId: string | null;
};

/** States assigned by WCA user id (newcomers without a `persons` row). */
export async function getPersonStateOverrideMap(
  wcaUserIds: readonly number[],
): Promise<Map<number, PersonStateOverrideLookup>> {
  const unique = [...new Set(wcaUserIds)];
  if (unique.length === 0) return new Map();

  const rows = await db
    .select({
      wcaUserId: personStateOverride.wcaUserId,
      stateId: personStateOverride.stateId,
      stateName: state.name,
      wcaId: personStateOverride.wcaId,
    })
    .from(personStateOverride)
    .innerJoin(state, eq(personStateOverride.stateId, state.id))
    .where(inArray(personStateOverride.wcaUserId, unique));

  return new Map(
    rows.map((row) => [
      row.wcaUserId,
      { stateId: row.stateId, stateName: row.stateName, wcaId: row.wcaId },
    ]),
  );
}

/**
 * State id per WCA user: the person's own state, or the override assigned to
 * them when they have none (newcomers).
 */
export async function getCompetitorStateIds(
  persons: readonly { wcaUserId: number; wcaId?: string | null }[],
): Promise<Map<number, string | null>> {
  const [states, overrides] = await Promise.all([
    getPersonStateMap(persons.flatMap((p) => (p.wcaId ? [p.wcaId] : []))),
    getPersonStateOverrideMap(persons.map((p) => p.wcaUserId)),
  ]);
  return new Map(
    persons.map((p) => [
      p.wcaUserId,
      (p.wcaId ? states.get(p.wcaId)?.stateId : null) ??
        overrides.get(p.wcaUserId)?.stateId ??
        null,
    ]),
  );
}

export type GroupMembershipRow = {
  wcaId: string;
  id: string;
  name: string;
  image: string | null;
  icon: string | null;
};

/** Active, publicly listed memberships of the given group kind. */
export async function getGroupMemberships(
  wcaIds: readonly string[],
  kind: "community" | "sponsor",
): Promise<GroupMembershipRow[]> {
  if (wcaIds.length === 0) return [];
  return db
    .select({
      wcaId: groupMembership.personId,
      id: group.id,
      name: group.name,
      image: group.image,
      icon: group.icon,
    })
    .from(groupMembership)
    .innerJoin(group, eq(groupMembership.groupId, group.id))
    .where(
      and(
        inArray(groupMembership.personId, [...wcaIds]),
        eq(groupMembership.hideFromRoster, false),
        eq(group.kind, kind),
        eq(group.isActive, true),
      ),
    )
    .orderBy(asc(group.name));
}

export type PersonAffiliations = {
  /** State team the person belongs to (their state's team), when it applies. */
  team: {
    stateId: string;
    name: string;
    image: string | null;
    icon: string | null;
  } | null;
  communities: Omit<GroupMembershipRow, "wcaId">[];
};

/**
 * Team and communities of a person, from the main site's data. Only people with a
 * WCA ID can belong to them, and people hidden from rosters are left out.
 */
export async function getPersonAffiliations(
  wcaId: string,
): Promise<PersonAffiliations> {
  const [teamRows, memberships] = await Promise.all([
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
    getGroupMemberships([wcaId], "community"),
  ]);

  return {
    team: teamRows[0] ?? null,
    communities: memberships.map(({ id, name, image, icon }) => ({
      id,
      name,
      image,
      icon,
    })),
  };
}
