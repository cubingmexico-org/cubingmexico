import { describe, expect, it } from "vitest";
import { eventIconClass, eventNames } from "./events";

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
