import type { ExtendedPerson, Person, PersonCommunity } from "@/types/wcif";
import type { PersonCommunityRow } from "@/db/queries";

function groupRowsByWcaId(
  rows: PersonCommunityRow[],
): Map<string, PersonCommunity[]> {
  const byWcaId = new Map<string, PersonCommunity[]>();
  for (const row of rows) {
    const list = byWcaId.get(row.wcaId) ?? [];
    list.push({
      id: row.id,
      name: row.name,
      image: row.image,
      icon: row.icon,
    });
    byWcaId.set(row.wcaId, list);
  }
  return byWcaId;
}

export function enrichPersonsWithStates(
  persons: Person[],
  competitorStates: { wcaId: string; stateId: string | null }[],
  competitorCommunities: PersonCommunityRow[] = [],
  competitorSponsors: PersonCommunityRow[] = [],
): ExtendedPerson[] {
  const communitiesByWcaId = groupRowsByWcaId(competitorCommunities);
  const sponsorsByWcaId = groupRowsByWcaId(competitorSponsors);

  return persons.map((person) => {
    const state = competitorStates.find(
      (entry) => entry.wcaId === person.wcaId,
    );

    return {
      ...person,
      stateId: state ? state.stateId : null,
      communities: person.wcaId
        ? (communitiesByWcaId.get(person.wcaId) ?? [])
        : [],
      sponsors: person.wcaId ? (sponsorsByWcaId.get(person.wcaId) ?? []) : [],
    };
  });
}
