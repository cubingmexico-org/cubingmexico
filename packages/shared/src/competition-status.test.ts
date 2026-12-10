import { describe, expect, it } from "vitest";
import {
  isCompetitionDateInProgress,
  isCompetitionFinished,
} from "./competition-status";

describe("isCompetitionDateInProgress", () => {
  it("is true on start and end calendar days", () => {
    expect(
      isCompetitionDateInProgress(
        "2026-12-05",
        "2026-12-06",
        new Date("2026-12-05T18:00:00.000Z"),
      ),
    ).toBe(true);
    expect(
      isCompetitionDateInProgress(
        "2026-12-05",
        "2026-12-06",
        new Date("2026-12-06T23:00:00.000Z"),
      ),
    ).toBe(true);
  });

  it("is false before start and after the end day", () => {
    expect(
      isCompetitionDateInProgress(
        "2026-12-05",
        "2026-12-06",
        new Date("2026-12-04T23:00:00.000Z"),
      ),
    ).toBe(false);
    expect(
      isCompetitionDateInProgress(
        "2026-12-05",
        "2026-12-06",
        new Date("2026-12-07T00:00:00.000Z"),
      ),
    ).toBe(false);
  });
});

describe("isCompetitionFinished", () => {
  it("is false until two days after the end date", () => {
    expect(
      isCompetitionFinished("2026-12-06", new Date("2026-12-07T23:00:00.000Z")),
    ).toBe(false);
    expect(
      isCompetitionFinished("2026-12-06", new Date("2026-12-08T00:00:00.000Z")),
    ).toBe(true);
  });

  it("is false for missing or invalid dates", () => {
    expect(isCompetitionFinished(null)).toBe(false);
    expect(isCompetitionFinished("nope")).toBe(false);
  });
});
