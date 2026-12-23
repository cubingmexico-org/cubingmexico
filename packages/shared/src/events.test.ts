import { describe, expect, it } from "vitest";
import { compareEventIds, eventIconClass, eventNames } from "./events";

describe("compareEventIds", () => {
  it("sorts in WCA event order with unknown ids last", () => {
    expect(
      ["zzz", "333mbf", "222", "333", "333ft", "sq1"].sort(compareEventIds),
    ).toEqual(["333", "222", "sq1", "333mbf", "333ft", "zzz"]);
  });
});

describe("eventIconClass", () => {
  it("uses unofficial-* for FTO", () => {
    expect(eventIconClass("fto")).toBe("cubing-icon unofficial-fto");
  });

  it("uses event-* for official WCA events", () => {
    expect(eventIconClass("333")).toBe("cubing-icon event-333");
    expect(eventIconClass("clock")).toBe("cubing-icon event-clock");
  });
});

describe("eventNames", () => {
  it("names FTO in full", () => {
    expect(eventNames.fto).toBe("Face-Turning Octahedron");
  });
});
