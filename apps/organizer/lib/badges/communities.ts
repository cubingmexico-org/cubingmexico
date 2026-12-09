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

export function communityLogoUrl(
  communities: PersonCommunity[] | undefined,
  communityId: CanvasElement["communityId"] = "first",
): string {
  const selected = resolveCommunitySelection(communities, communityId);
  const community = selected[0];
  return community?.icon || community?.image || "/logo.svg";
}

/** Deduped communities across people, sorted by name. */
export function uniqueCommunitiesFromPersons(
  persons: { communities?: PersonCommunity[] }[],
): PersonCommunity[] {
  const map = new Map<string, PersonCommunity>();
  for (const person of persons) {
    for (const community of person.communities ?? []) {
      map.set(community.id, community);
    }
  }
  return [...map.values()].sort((a, b) => a.name.localeCompare(b.name, "es"));
}
