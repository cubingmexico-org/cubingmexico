import { describe, expect, it } from "vitest";
import {
  buildPrStats,
  collectCompetitionBests,
  computeKinchRows,
  computePersonalRecords,
  kinchRatio,
  type PriorBests,
  type StatsCompetitor,
} from "./stats";
import type {
  EnrichedLiveCompetitor,
  EnrichedLiveResult,
  EnrichedLiveRoundDetails,
} from "./types";

function competitor(
  id: number,
  overrides: Partial<EnrichedLiveCompetitor> = {},
): EnrichedLiveCompetitor {
  return {
    id,
    user_id: id,
    registrant_id: id,
    name: `Competitor ${id}`,
    country_iso2: "MX",
    wca_id: `2015TEST0${id}`,
    stateId: "JAL",
    stateName: "Jalisco",
    ...overrides,
  };
}

function result(
  registrationId: number,
  eventId: string,
  best: number,
  average: number,
): EnrichedLiveResult {
  return {
    global_pos: 1,
    local_pos: 1,
    registration_id: registrationId,
    best,
    average,
    single_record_tag: null,
    average_record_tag: null,
    advancing: false,
    advancing_questionable: false,
    last_attempt_entered_at: null,
    event_id: eventId,
    attempts: [],
    result_id: registrationId * 1000 + best,
    round_wcif_id: `${eventId}-r1`,
    stateSingleRecord: null,
    stateAverageRecord: null,
  };
}

function round(
  id: string,
  competitors: EnrichedLiveCompetitor[],
  results: EnrichedLiveResult[],
): EnrichedLiveRoundDetails {
  return {
    id,
    format: "a",
    state: "locked",
    round_id: 1,
    competitors,
    results,
    competitionName: "Test",
    scoretakingSoftware: "internal",
  };
}

function stats(
  key: string,
  events: [string, number | null, number | null][],
  overrides: Partial<StatsCompetitor> = {},
): StatsCompetitor {
  return {
    key,
    name: key,
    wcaId: key,
    countryIso2: "MX",
    stateId: null,
    stateName: null,
    events: new Map(
      events.map(([eventId, single, average]) => [
        eventId,
        { single, average },
      ]),
    ),
    ...overrides,
  };
}

describe("collectCompetitionBests", () => {
  it("keeps the best single and average across rounds", () => {
    const a = competitor(1);
    const map = collectCompetitionBests([
      round("333-r1", [a], [result(1, "333", 900, 1100)]),
      round("333-r2", [a], [result(1, "333", 800, -1)]),
    ]);
    const bests = map.get(a.wca_id!)?.events.get("333");
    expect(bests).toEqual({ single: 800, average: 1100 });
  });

  it("keys newcomers by registrant id", () => {
    const newcomer = competitor(2, { wca_id: null });
    const map = collectCompetitionBests([
      round("333-r1", [newcomer], [result(2, "333", 900, 1000)]),
    ]);
    expect([...map.keys()]).toEqual(["r-2"]);
  });
});

describe("computePersonalRecords", () => {
  const prior: PriorBests = new Map([
    [
      "A",
      new Map([
        ["333", { single: 900, average: 1000 }],
        ["222", { single: 300, average: null }],
      ]),
    ],
  ]);

  it("counts improvements over the prior PB and ignores ties and worse marks", () => {
    const prs = computePersonalRecords(
      stats("A", [
        ["333", 850, 1000],
        ["222", 350, null],
      ]),
      prior,
    );
    expect(prs).toHaveLength(1);
    expect(prs[0]).toMatchObject({
      eventId: "333",
      type: "single",
      previous: 900,
    });
    expect(prs[0]?.improvementPct).toBeCloseTo((50 / 900) * 100);
  });

  it("counts first results in an event as PRs without a percentage", () => {
    const prs = computePersonalRecords(
      stats("A", [["444", 2000, 2500]]),
      prior,
    );
    expect(prs.map((p) => [p.type, p.previous, p.improvementPct])).toEqual([
      ["single", null, null],
      ["average", null, null],
    ]);
  });

  it("skips newcomers and foreign competitors", () => {
    expect(
      computePersonalRecords(
        stats("r-1", [["333", 800, 900]], { wcaId: null }),
        prior,
      ),
    ).toEqual([]);
    expect(
      computePersonalRecords(
        stats("A", [["333", 800, 900]], { countryIso2: "US" }),
        prior,
      ),
    ).toEqual([]);
  });
});

describe("buildPrStats", () => {
  it("sorts by PR count and ranks improvements by percentage", () => {
    const prior: PriorBests = new Map([
      ["A", new Map([["333", { single: 1000, average: 1000 }]])],
      ["B", new Map([["333", { single: 1000, average: 1000 }]])],
    ]);
    const { leaders, improvements, total } = buildPrStats(
      [stats("A", [["333", 900, 1100]]), stats("B", [["333", 500, 800]])],
      prior,
    );
    expect(total).toBe(3);
    expect(leaders.map((l) => [l.key, l.prs])).toEqual([
      ["B", 2],
      ["A", 1],
    ]);
    expect(improvements[0]).toMatchObject({ key: "B", type: "single" });
  });
});

describe("kinch", () => {
  it("computes ratios and handles 333mbf", () => {
    expect(kinchRatio("333", 1000, 800)).toBeCloseTo(80);
    expect(kinchRatio("333", null, 800)).toBe(0);
    expect(kinchRatio("333mbf", 960200, 960200)).toBeCloseTo(100);
  });

  it("scores the best result of the competition as 100", () => {
    const rows = computeKinchRows({
      competitors: [
        stats("A", [["333", 900, 900]]),
        stats("B", [["333", 1000, 1000]]),
      ],
      kinchEventIds: ["333"],
    });

    expect(rows.map((r) => [r.key, r.rank])).toEqual([
      ["A", 1],
      ["B", 2],
    ]);
    expect(rows[0]?.events["333"]).toBeCloseTo(100);
    expect(rows[1]?.events["333"]).toBeCloseTo(90);
  });

  it("averages over every event, scoring 0 where a person did not compete", () => {
    const rows = computeKinchRows({
      competitors: [
        stats("A", [
          ["333", 900, 900],
          ["222", 300, 300],
        ]),
        stats("B", [["333", 1000, 1000]]),
      ],
      kinchEventIds: ["333", "222"],
    });

    const byKey = new Map(rows.map((r) => [r.key, r]));
    expect(byKey.get("A")?.overall).toBeCloseTo(100);
    expect(byKey.get("B")?.overall).toBeCloseTo(45);
    expect(byKey.get("B")?.events["222"]).toBe(0);
  });

  it("uses every competitor as reference, whatever their country", () => {
    const rows = computeKinchRows({
      competitors: [
        stats("A", [["333", 1000, 1000]]),
        stats("F", [["333", 800, 800]], { countryIso2: "US" }),
      ],
      kinchEventIds: ["333"],
    });

    const byKey = new Map(rows.map((r) => [r.key, r]));
    expect(byKey.get("F")?.events["333"]).toBeCloseTo(100);
    expect(byKey.get("F")?.countryIso2).toBe("US");
    expect(byKey.get("A")?.events["333"]).toBeCloseTo(80);
  });

  it("ignores prior bests: only results of the competition count", () => {
    const rows = computeKinchRows({
      competitors: [stats("A", [["333", 1100, 1100]])],
      kinchEventIds: ["333"],
    });
    expect(rows[0]?.events["333"]).toBeCloseTo(100);
  });

  it("takes the better of the single and average ratio in single events", () => {
    const rows = computeKinchRows({
      competitors: [
        stats("A", [["333bf", 2000, 1250]]),
        stats("B", [["333bf", 1250, 2000]]),
        stats("C", [["333bf", 1000, 1000]]),
      ],
      kinchEventIds: ["333bf"],
    });

    const byKey = new Map(rows.map((r) => [r.key, r]));
    // A: single 1000/2000 = 50, average 1000/1250 = 80.
    expect(byKey.get("A")?.events["333bf"]).toBeCloseTo(80);
    // B: single 1000/1250 = 80, average 1000/2000 = 50.
    expect(byKey.get("B")?.events["333bf"]).toBeCloseTo(80);
    expect(byKey.get("C")?.events["333bf"]).toBeCloseTo(100);
  });
});
