import type { CanvasElement } from "@/types/canvas";
import type { PersonCommunity } from "@/types/wcif";
import { joinPersons } from "@/lib/utils";

export function resolveCommunitySelection(
  communities: PersonCommunity[] | undefined,
  communityId: CanvasElement["communityId"] = "first",
): PersonCommunity[] {
  const list = communities ?? [];
  if (list.length === 0) return [];

  if (communityId === "all") return list;
  if (!communityId || communityId === "first") return [list[0]!];

  const match = list.find((c) => c.id === communityId);
  return match ? [match] : [];
}

export function communityDisplayName(
  communities: PersonCommunity[] | undefined,
  communityId: CanvasElement["communityId"] = "first",
): string {
  const selected = resolveCommunitySelection(communities, communityId);
  if (selected.length === 0) return "Desconocido";
  if (selected.length === 1) return selected[0]!.name;
  return joinPersons(selected.map((c) => c.name));
}

/**
 * Community ids an image element is limited to. Designs saved before multi-select
 * stored a single `communityId`; "first"/"all" there mean "any".
 */
export function allowedCommunityIds(
  element: Pick<CanvasElement, "communityIds" | "communityId">,
): string[] {
  if (element.communityIds?.length) return element.communityIds;
  const { communityId } = element;
  if (communityId && communityId !== "first" && communityId !== "all") {
    return [communityId];
  }
  return [];
}

/**
 * Logo of the person's first group (communities or sponsors, ordered by name)
 * that is in `allowedIds`; any group when `allowedIds` is empty. Null when the
 * person has none or the group has no image.
 */
export function groupLogoUrl(
  groups: PersonCommunity[] | undefined,
  allowedIds: string[] = [],
): string | null {
  const list = groups ?? [];
  const group =
    allowedIds.length === 0
      ? list[0]
      : list.find((candidate) => allowedIds.includes(candidate.id));
  return group?.icon || group?.image || null;
}

/** Deduped groups across people, sorted by name. */
export function uniqueGroups(
  groupLists: (PersonCommunity[] | undefined)[],
): PersonCommunity[] {
  const map = new Map<string, PersonCommunity>();
  for (const list of groupLists) {
    for (const group of list ?? []) {
      map.set(group.id, group);
    }
  }
  return [...map.values()].sort((a, b) => a.name.localeCompare(b.name, "es"));
}

/** Deduped communities across people, sorted by name. */
export function uniqueCommunitiesFromPersons(
  persons: { communities?: PersonCommunity[] }[],
): PersonCommunity[] {
  return uniqueGroups(persons.map((person) => person.communities));
}

/** Deduped sponsors across people, sorted by name. */
export function uniqueSponsorsFromPersons(
  persons: { sponsors?: PersonCommunity[] }[],
): PersonCommunity[] {
  return uniqueGroups(persons.map((person) => person.sponsors));
}
