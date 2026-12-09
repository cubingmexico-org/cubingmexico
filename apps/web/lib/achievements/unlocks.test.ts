import { describe, expect, it } from "vitest";
import {
  filterUnlocksByYear,
  sortUnlocks,
  toIsoDate,
  unlockMilestonesFromDates,
} from "./unlocks";

describe("unlockMilestonesFromDates", () => {
  it("emits thresholds when chronological dates cross them", () => {
    const dates = Array.from(
      { length: 25 },
      (_, i) => `2020-01-${String(i + 1).padStart(2, "0")}`,
    );
    const unlocks = unlockMilestonesFromDates({
      datesAsc: dates,
      idFor: (n) => `podiums_${n}`,
      labelFor: (n) => `${n} podios`,
      skipThresholds: new Set([1]),
    });

    expect(unlocks.map((u) => u.id)).toEqual(["podiums_10", "podiums_25"]);
    expect(unlocks[0]?.unlockedAt).toBe("2020-01-10");
    expect(unlocks[1]?.unlockedAt).toBe("2020-01-25");
  });
});

describe("filterUnlocksByYear", () => {
  it("keeps unlocks whose date falls in the year", () => {
    const unlocks = sortUnlocks([
      {
        id: "a",
        category: "first",
        label: "A",
        unlockedAt: "2023-05-01",
      },
      {
        id: "b",
        category: "milestone",
        label: "B",
        unlockedAt: "2024-12-31",
      },
      {
        id: "c",
        category: "role",
        label: "C",
        unlockedAt: null,
      },
    ]);

    expect(filterUnlocksByYear(unlocks, 2024).map((u) => u.id)).toEqual(["b"]);
  });
});

describe("toIsoDate", () => {
  it("normalizes date strings and Date objects", () => {
    expect(toIsoDate("2024-06-15T12:00:00.000Z")).toBe("2024-06-15");
    expect(toIsoDate(new Date("2024-06-15T00:00:00.000Z"))).toBe("2024-06-15");
    expect(toIsoDate(null)).toBeNull();
  });
});
