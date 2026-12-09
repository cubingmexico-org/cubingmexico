import type { ExtendedPerson, Person, PersonCommunity } from "@/types/wcif";
import type { PersonCommunityRow } from "@/db/queries";

export function enrichPersonsWithStates(
  persons: Person[],
  competitorStates: { wcaId: string; stateId: string | null }[],
  competitorCommunities: PersonCommunityRow[] = [],
): ExtendedPerson[] {
  const communitiesByWcaId = new Map<string, PersonCommunity[]>();
  for (const row of competitorCommunities) {
    const list = communitiesByWcaId.get(row.wcaId) ?? [];
    list.push({
      id: row.id,
      name: row.name,
      image: row.image,
      icon: row.icon,
    });
    communitiesByWcaId.set(row.wcaId, list);
  }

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
    };
  });
}
