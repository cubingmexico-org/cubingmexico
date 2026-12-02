import { describe, expect, it } from "vitest";
import { MAX_OVERVIEW_HIGHLIGHTS } from "../../../_lib/share-types";
import {
  formatCuberDetail,
  formatMedalLine,
  sectionShareFilename,
  takeTopNamedCounts,
  takeTopPodiumEvents,
} from "./section-share";
import {
  buildOverviewHighlights,
  pickBestPrImprovement,
  type ShareHighlightSource,
} from "./share-highlights";

function baseSource(
  overrides: Partial<ShareHighlightSource> = {},
): ShareHighlightSource {
  return {
    competitionCount: 14,
    eventCount: 8,
    podiums: { total: 21, gold: 5, silver: 8, bronze: 8 },
    personalBests: {
      totalBreaks: 40,
      singleBreaks: 23,
      averageBreaks: 17,
    },
    solves: { totalSolves: 929, totalAttempts: 994 },
    records: { wr: 0, nar: 0, nr: 0, sr: 14 },
    championshipPodiums: { total: 0 },
    travelKm: 9020,
    prStreak: { length: 14 },
    states: {
      visits: Array.from({ length: 9 }, (_, i) => ({ stateId: `S${i}` })),
      firstTime: [{ stateId: "A" }, { stateId: "B" }, { stateId: "C" }],
    },
    staff: { organized: [], delegated: [] },
    kinchSor: { kinchBefore: 40, kinchAfter: 45.5 },
    mollerz: { tierBefore: "Bronce", tierAfter: "Plata" },
    cubers: { total: 120, topName: "Ana", topShared: 8 },
    goals: { achieved: 3, total: 5 },
    unofficial: { competitionCount: 2, resultCount: 6 },
    bestPrImprovement: {
      eventId: "333",
      eventName: "3x3x3",
      type: "single",
      improvement: 50,
      improvementPercent: 12.5,
    },
    ...overrides,
  };
}

describe("buildOverviewHighlights", () => {
  it("orders high-signal stats first and skips zeros", () => {
    const highlights = buildOverviewHighlights(baseSource());
    expect(highlights.map((h) => h.id).slice(0, 5)).toEqual([
      "competitions",
      "podiums",
      "prs",
      "solves",
      "records",
    ]);
    expect(highlights.every((h) => h.value !== "0")).toBe(true);
  });

  it("caps at MAX_OVERVIEW_HIGHLIGHTS", () => {
    const highlights = buildOverviewHighlights(baseSource());
    expect(highlights.length).toBeLessThanOrEqual(MAX_OVERVIEW_HIGHLIGHTS);
  });

  it("omits empty optional blocks", () => {
    const highlights = buildOverviewHighlights(
      baseSource({
        kinchSor: null,
        mollerz: null,
        cubers: null,
        goals: null,
        unofficial: null,
        bestPrImprovement: null,
        championshipPodiums: { total: 0 },
        staff: { organized: [], delegated: [] },
        eventCount: 0,
        travelKm: null,
        prStreak: null,
        states: { visits: [], firstTime: [] },
      }),
    );
    expect(highlights.map((h) => h.id)).toEqual([
      "competitions",
      "podiums",
      "prs",
      "solves",
      "records",
    ]);
  });
});

describe("section share helpers", () => {
  it("formats medal and cuber detail lines", () => {
    expect(formatMedalLine({ gold: 2, silver: 0, bronze: 1 })).toBe(
      "2 oro · 1 bronce",
    );
    expect(formatCuberDetail("María Guadalupe López", 4)).toBe(
      "más con María López (4)",
    );
    expect(formatCuberDetail(null, 4)).toBeNull();
  });

  it("builds section filenames", () => {
    expect(
      sectionShareFilename(
        { name: "Ada", wcaId: "2015ADAM01", year: 2025 },
        "podiums",
      ),
    ).toBe("resumen-2025-2015ADAM01-podiums.png");
  });

  it("ranks podium events by medal weight", () => {
    expect(
      takeTopPodiumEvents(
        [
          { eventId: "222", eventName: "2x2", gold: 0, silver: 2, bronze: 0 },
          { eventId: "333", eventName: "3x3", gold: 1, silver: 0, bronze: 1 },
          { eventId: "444", eventName: "4x4", gold: 0, silver: 0, bronze: 3 },
        ],
        2,
      ).map((row) => row.eventName),
    ).toEqual(["3x3", "2x2"]);
  });

  it("ranks named counts and drops empties", () => {
    expect(
      takeTopNamedCounts(
        [
          { name: "3x3", count: 4, eventId: "333" },
          { name: "", count: 9 },
          { name: "2x2", count: 0, eventId: "222" },
          { name: "4x4", count: 7, eventId: "444" },
        ],
        2,
      ).map((row) => row.name),
    ).toEqual(["4x4", "3x3"]);
  });
});

describe("pickBestPrImprovement", () => {
  it("picks the largest percent improvement across single and average", () => {
    const best = pickBestPrImprovement({
      singleImprovements: [
        {
          eventId: "333",
          eventName: "3x3x3",
          improvement: 100,
          improvementPercent: 5,
        },
      ],
      averageImprovements: [
        {
          eventId: "222",
          eventName: "2x2x2",
          improvement: 40,
          improvementPercent: 18,
        },
      ],
    });
    expect(best).toMatchObject({
      eventId: "222",
      type: "average",
      improvementPercent: 18,
    });
  });

  it("returns null when there are no positive improvements", () => {
    expect(
      pickBestPrImprovement({
        singleImprovements: [
          {
            eventId: "333",
            eventName: "3x3x3",
            improvement: null,
            improvementPercent: null,
          },
        ],
        averageImprovements: [],
      }),
    ).toBeNull();
  });
});
