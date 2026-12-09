export type LiveWcifPerson = {
  name: string;
  wcaId: string | null;
  registrantId: number;
  countryIso2: string | null;
};

type WcifPersonLike = {
  name?: string;
  wcaId?: string | null;
  registrantId?: number | null;
  countryIso2?: string | null;
  registration?: { status?: string; isCompeting?: boolean } | null;
};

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
      countryIso2: person.countryIso2 ?? null,
    });
  }

  return out.sort((a, b) => a.name.localeCompare(b.name, "es"));
}
