import {
  personRoleFlags,
  wcifRolesByUserId,
  type CheckInStatus,
  type StoredCheckInStatus,
} from "./check-in";
import { extractLiveWcifPersons } from "./wcif-persons";

export type GiveawayAudience = "competitors" | "staff";
export type GiveawayPool = "all" | "present";

export type GiveawayPerson = {
  wcaUserId: number;
  name: string;
  wcaId: string | null;
  registrantId: number | null;
  countryIso2: string | null;
  stateId?: string | null;
  stateName?: string | null;
  status: CheckInStatus;
  isCompeting: boolean;
  isOrganizerOrDelegate: boolean;
  hasExplicitStaffRole: boolean;
};

export type GiveawayPresets = {
  audience: GiveawayAudience;
  pool: GiveawayPool;
  excludeOrganizers: boolean;
};

type RawWcifPerson = {
  name?: string;
  wcaUserId?: number | null;
  wcaId?: string | null;
  registrantId?: number | null;
  countryIso2?: string | null;
  roles?: unknown;
};

/**
 * Competing check-in roster plus non-competing people who hold an explicit
 * staff, organizer, or delegate WCIF role.
 */
export function buildGiveawayRoster(
  wcif: unknown,
  statuses: ReadonlyMap<number, StoredCheckInStatus>,
): GiveawayPerson[] {
  const competing = extractLiveWcifPersons(wcif).filter(
    (person): person is typeof person & { wcaUserId: number } =>
      person.wcaUserId != null,
  );
  const competingIds = new Set(competing.map((person) => person.wcaUserId));
  const rolesByUserId = wcifRolesByUserId(wcif);

  const people: GiveawayPerson[] = competing.map((person) => ({
    wcaUserId: person.wcaUserId,
    name: person.name,
    wcaId: person.wcaId,
    registrantId: person.registrantId,
    countryIso2: person.countryIso2,
    status: statuses.get(person.wcaUserId) ?? "pending",
    isCompeting: true,
    ...personRoleFlags(rolesByUserId.get(person.wcaUserId)),
  }));

  const rawPersons = (wcif as { persons?: RawWcifPerson[] } | null)?.persons;
  if (Array.isArray(rawPersons)) {
    for (const person of rawPersons) {
      if (person.wcaUserId == null) continue;
      if (!person.name?.trim()) continue;
      if (competingIds.has(person.wcaUserId)) continue;
      const flags = personRoleFlags(person.roles);
      if (!flags.hasExplicitStaffRole && !flags.isOrganizerOrDelegate) continue;
      people.push({
        wcaUserId: person.wcaUserId,
        name: person.name.trim(),
        wcaId: person.wcaId ?? null,
        registrantId: person.registrantId ?? null,
        countryIso2: person.countryIso2 ?? null,
        status: statuses.get(person.wcaUserId) ?? "pending",
        isCompeting: false,
        ...flags,
      });
    }
  }

  return people.sort((a, b) => a.name.localeCompare(b.name, "es"));
}

export function giveawayAudiencePersons(
  roster: readonly GiveawayPerson[],
  audience: GiveawayAudience,
): GiveawayPerson[] {
  return roster.filter((person) =>
    audience === "staff"
      ? person.hasExplicitStaffRole || person.isOrganizerOrDelegate
      : person.isCompeting,
  );
}

/** Drops organizers and delegates when the exclude toggle is on. */
export function giveawayPoolPersons(
  persons: readonly GiveawayPerson[],
  excludeOrganizers: boolean,
): GiveawayPerson[] {
  if (!excludeOrganizers) return [...persons];
  return persons.filter((person) => !person.isOrganizerOrDelegate);
}

export function presetGiveawayIds(
  persons: readonly GiveawayPerson[],
  presets: Pick<GiveawayPresets, "pool" | "excludeOrganizers">,
): number[] {
  return persons
    .filter((person) => {
      if (presets.pool === "present" && person.status !== "present") {
        return false;
      }
      if (presets.excludeOrganizers && person.isOrganizerOrDelegate) {
        return false;
      }
      return true;
    })
    .map((person) => person.wcaUserId);
}

export function selectedGiveawayPersons(
  persons: readonly GiveawayPerson[],
  selectedIds: ReadonlySet<number>,
): GiveawayPerson[] {
  return persons.filter((person) => selectedIds.has(person.wcaUserId));
}

/** Fair index in `[0, length)` using rejection sampling. */
export function pickRandomIndex(length: number): number {
  if (!Number.isInteger(length) || length <= 0) {
    throw new Error("Cannot pick from an empty list");
  }
  const max = 0x1_0000_0000;
  const limit = max - (max % length);
  const buf = new Uint32Array(1);
  let value = 0;
  do {
    crypto.getRandomValues(buf);
    value = buf[0] ?? 0;
  } while (value >= limit);
  return value % length;
}
