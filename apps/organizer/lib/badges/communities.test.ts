import { describe, expect, it } from "vitest";
import {
  communityDisplayName,
  communityLogoUrl,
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
    expect(communityLogoUrl(communities, "b")).toBe("/b.png");
    expect(communityLogoUrl([], "first")).toBe("/logo.svg");
  });
});
