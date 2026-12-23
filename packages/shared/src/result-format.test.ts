import { describe, expect, it } from "vitest";
import {
  compareRoundResults,
  ranksByAverage,
  rankingValue,
} from "./result-format";

describe("ranking helpers", () => {
  it("ranks average and mean formats by average, the rest by single", () => {
    expect(ranksByAverage("a")).toBe(true);
    expect(ranksByAverage("m")).toBe(true);
    for (const format of ["1", "2", "3", "5", "h", null]) {
      expect(ranksByAverage(format)).toBe(false);
    }
    expect(rankingValue("a", 900, 1000)).toBe(1000);
    expect(rankingValue("3", 900, 1000)).toBe(900);
  });

  it("orders results by ranking value, DNF last, then best single", () => {
    const rows = [
      { id: "dnf", best: 800, average: -1 },
      { id: "slow", best: 900, average: 1200 },
      { id: "tieWorseSingle", best: 950, average: 1000 },
      { id: "tieBetterSingle", best: 920, average: 1000 },
    ];
    expect(
      [...rows].sort((a, b) => compareRoundResults("a", a, b)).map((r) => r.id),
    ).toEqual(["tieBetterSingle", "tieWorseSingle", "slow", "dnf"]);
    expect(
      compareRoundResults(
        "a",
        { best: 900, average: 1000 },
        { best: 900, average: 1000 },
      ),
    ).toBe(0);
    expect(
      compareRoundResults(
        "1",
        { best: 30, average: 0 },
        { best: 25, average: 0 },
      ),
    ).toBeGreaterThan(0);
  });
});
