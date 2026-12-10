import { describe, expect, it } from "vitest";
import {
  communityDisplayName,
  allowedCommunityIds,
  groupLogoUrl,
  resolveCommunitySelection,
} from "./communities";

const communities = [
  { id: "a", name: "Alpha", image: "/a.png", icon: "/a-icon.png" },
  { id: "b", name: "Beta", image: "/b.png", icon: null },
];

describe("community badge helpers", () => {
  it("picks first, all, or a specific community", () => {
    expect(resolveCommunitySelection(communities, "first")).toEqual([
      communities[0],
    ]);
    expect(resolveCommunitySelection(communities, "all")).toEqual(communities);
    expect(resolveCommunitySelection(communities, "b")).toEqual([
      communities[1],
    ]);
  });

  it("formats names and logo URLs", () => {
    expect(communityDisplayName(communities, "all")).toBe("Alpha y Beta");
  });

  it("picks the first allowed group's logo, or null", () => {
    expect(groupLogoUrl(communities)).toBe("/a-icon.png");
    expect(groupLogoUrl(communities, ["b"])).toBe("/b.png");
    expect(groupLogoUrl(communities, ["zzz"])).toBeNull();
    expect(groupLogoUrl([])).toBeNull();
  });

  it("reads allowed ids from new and legacy elements", () => {
    expect(allowedCommunityIds({ communityIds: ["a", "b"] })).toEqual([
      "a",
      "b",
    ]);
    expect(allowedCommunityIds({ communityId: "b" })).toEqual(["b"]);
    expect(allowedCommunityIds({ communityId: "first" })).toEqual([]);
    expect(allowedCommunityIds({})).toEqual([]);
  });
});
