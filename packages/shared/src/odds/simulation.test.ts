import { describe, expect, it } from "vitest";
import {
  buildObservedHistogram,
  fitCompetitorStats,
  getOddsEventFormat,
  runOddsHistory,
  runSimulations,
} from "./index";

describe("odds engine", () => {
  it("handles WCA tie-breaking (average then best single)", () => {
    const results = runSimulations(
      [
        {
          id: "A",
          name: "A",
          stats: null,
          enteredResults: [1000, 1000, 1000, 1000, 1000],
        },
        {
          id: "B",
          name: "B",
          stats: null,
          enteredResults: [900, 1000, 1000, 1000, 1100],
        },
        {
          id: "C",
          name: "C",
          stats: null,
          enteredResults: [950, 1050, 1050, 1050, 1150],
        },
        {
          id: "D",
          name: "D",
          stats: null,
          enteredResults: [900, 1000, 1000, 1000, 1100],
        },
      ],
      { format: "ao5", includeDnf: false, simulationCount: 1, seed: 42 },
    );

    // B and D tie for 1st (avg 1000, best 900)
    expect(results[1]!.winProbability).toBe(1);
    expect(results[3]!.winProbability).toBe(1);
    // A is 3rd (index 2) with avg 1000, best 1000
    expect(results[0]!.rankProbabilities[2]).toBe(1);
    // C is 4th (index 3) with avg 1050
    expect(results[2]!.rankProbabilities[3]).toBe(1);
  });

  it("handles manual DNF solves in Ao5", () => {
    const results = runSimulations(
      [
        {
          id: "DNF",
          name: "DNFer",
          stats: null,
          enteredResults: [-1, -1, 1000, 1000, 1000],
        },
        {
          id: "CLN",
          name: "Clean",
          stats: null,
          enteredResults: [1200, 1200, 1200, 1200, 1200],
        },
      ],
      { format: "ao5", includeDnf: false, simulationCount: 1, seed: 7 },
    );

    expect(results[1]!.winProbability).toBe(1);
    expect(results[0]!.winProbability).toBe(0);
  });

  it("scales FMC move counts properly", () => {
    const results = runSimulations(
      [
        { id: "F1", name: "FMC1", stats: null, enteredResults: [25, 26, 27] },
        { id: "F2", name: "FMC2", stats: null, enteredResults: [28, 29, 30] },
      ],
      { format: "fmc", includeDnf: false, simulationCount: 1, seed: 11 },
    );

    expect(results[0]!.winProbability).toBe(1);
    expect(results[1]!.winProbability).toBe(0);
  });

  it("keeps constant-time competitors at their exact time (zero variance in log space)", () => {
    const stats = fitCompetitorStats(
      [{ daysSince: 0, solves: [1000, 1000, 1000] }],
      180,
    );
    expect(stats).not.toBeNull();
    expect(stats!.shape).toBe(0);

    const results = runSimulations([{ id: "CONS", name: "Constant", stats }], {
      format: "ao5",
      includeDnf: false,
      simulationCount: 200,
      seed: 99,
    });

    const bins = results[0]!.averageHistogram;
    expect(bins.length).toBe(1);
    expect(bins[0]!.value).toBe(1000);
  });

  it("prevents bimodal BLD data from sampling impossible sub-floor times", () => {
    const batches = [
      { daysSince: 364, solves: [7270, -1, -1] },
      { daysSince: 329, solves: [9173, -1, -1, 8748, 9158] },
      { daysSince: 231, solves: [-1, -1, 8481, -1, 10046] },
      { daysSince: 196, solves: [7927, -1, 9046, 9229, 9228] },
      { daysSince: 105, solves: [3409, 3078, -1, 3352, 3483] },
      { daysSince: 105, solves: [3127, 2765, -1, -1, -1] },
      { daysSince: 84, solves: [3271, -1, -1, -1, -1] },
    ];

    const stats = fitCompetitorStats(batches, 180);
    expect(stats).not.toBeNull();
    expect(stats!.floor).toBeCloseTo(0.7 * 2765, 1);

    const results = runSimulations([{ id: "BLD", name: "Bimodal", stats }], {
      format: "bo3",
      includeDnf: false,
      simulationCount: 2000,
      seed: 1234,
    });

    const minBin = results[0]!.singleHistogram[0]!.value;
    expect(minBin).toBeGreaterThanOrEqual(1900);
  });

  it("computes 12-month odds history trajectories", () => {
    const history = runOddsHistory(
      [
        {
          id: "A",
          name: "Fast",
          batches: [
            { date: "2026-06-01", solves: [700, 720, 710, 690, 730] },
            { date: "2026-11-01", solves: [680, 700, 690, 710, 695] },
          ],
        },
        {
          id: "B",
          name: "Slower",
          batches: [
            { date: "2026-06-01", solves: [900, 920, 910, 890, 930] },
            { date: "2026-11-01", solves: [880, 900, 890, 910, 895] },
          ],
        },
      ],
      {
        format: getOddsEventFormat("333"),
        steps: 6,
        simulationCount: 500,
        referenceDate: new Date("2026-12-01T00:00:00Z"),
        seed: 55,
      },
    );

    expect(history).toHaveLength(6);
    const last = history[history.length - 1]!;
    expect(last.competitors[0]!.winProbability).toBeGreaterThan(0.95);
  });

  it("builds observed solve histograms", () => {
    const bins = buildObservedHistogram([1002, 1008, 1015, -1, 0]);
    expect(bins).toEqual([
      { value: 1000, probability: 2 / 3 },
      { value: 1010, probability: 1 / 3 },
    ]);
  });
});
