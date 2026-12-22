export type LiveWcifPerson = {
  name: string;
  wcaId: string | null;
  registrantId: number;
  /** WCA account id; stable for newcomers before they get a WCA ID. */
  wcaUserId: number | null;
  countryIso2: string | null;
  /** WCA profile picture (thumbnail when available). */
  avatarUrl?: string | null;
  /** Event IDs the person is registered for (WCIF `registration.eventIds`). */
  eventIds: string[];
  /** Cubing México state, filled in from the database when known. */
  stateId: string | null;
  stateName: string | null;
  /** Live check-in status, filled in from the database (absent = unknown). */
  checkInStatus?: "present" | "absent" | "pending";
  /**
   * True when at least one scoretaking result row exists in a fetched round.
   * Undefined when the list payload has not scanned rounds yet.
   */
  hasResults?: boolean;
};

type WcifPersonLike = {
  name?: string;
  wcaId?: string | null;
  wcaUserId?: number | null;
  registrantId?: number | null;
  countryIso2?: string | null;
  avatar?: { url?: string | null; thumbUrl?: string | null } | null;
  registration?: {
    status?: string;
    isCompeting?: boolean;
    eventIds?: string[];
  } | null;
};

/** WCA user id → profile picture URL, from a public WCIF. */
export function extractWcifAvatarsByUserId(wcif: unknown): Map<number, string> {
  const persons = (
    wcif as {
      persons?: {
        wcaUserId?: number | null;
        avatar?: { url?: string | null; thumbUrl?: string | null } | null;
      }[];
    } | null
  )?.persons;
  const map = new Map<number, string>();
  if (!Array.isArray(persons)) return map;
  for (const person of persons) {
    const url = person.avatar?.thumbUrl || person.avatar?.url;
    if (person.wcaUserId != null && url) map.set(person.wcaUserId, url);
  }
  return map;
}

/** WCA user id → gender ("m" | "f" | "o"), from a public WCIF. */
export function extractWcifGendersByUserId(wcif: unknown): Map<number, string> {
  const persons = (
    wcif as {
      persons?: {
        wcaUserId?: number | null;
        gender?: string | null;
      }[];
    } | null
  )?.persons;
  const map = new Map<number, string>();
  if (!Array.isArray(persons)) return map;
  for (const person of persons) {
    if (person.wcaUserId != null && person.gender) {
      map.set(person.wcaUserId, person.gender);
    }
  }
  return map;
}

/**
 * Registered competitors from a public WCIF (non-null registrantId).
 */
export function extractLiveWcifPersons(wcif: unknown): LiveWcifPerson[] {
  const persons = (wcif as { persons?: WcifPersonLike[] } | null)?.persons;
  if (!Array.isArray(persons)) return [];

  const out: LiveWcifPerson[] = [];
  for (const person of persons) {
    if (person.registrantId == null) continue;
    if (!person.name?.trim()) continue;
    // Prefer actively competing registrations when status is present.
    if (person.registration && person.registration.isCompeting === false) {
      continue;
    }
    out.push({
      name: person.name.trim(),
      wcaId: person.wcaId ?? null,
      registrantId: person.registrantId,
      wcaUserId: person.wcaUserId ?? null,
      countryIso2: person.countryIso2 ?? null,
      avatarUrl: person.avatar?.thumbUrl || person.avatar?.url || null,
      eventIds: Array.isArray(person.registration?.eventIds)
        ? person.registration.eventIds
        : [],
      stateId: null,
      stateName: null,
    });
  }

  return out.sort((a, b) => a.name.localeCompare(b.name, "es"));
}
