import { describe, expect, it } from "vitest";
import type { EnrichedLiveCompetitor, EnrichedLiveResult } from "./types";
import {
  buildCombinedDualRows,
  extractLinkedRoundIdsByRound,
  inferDualSiblingRoundId,
  mergeDualRoundResults,
  preferDualResult,
  resolveLinkedRoundId,
  resultsLookDual,
  siblingLinkedRoundId,
} from "./dual-rounds";

function result(
  partial: Partial<EnrichedLiveResult> & {
    registration_id: number;
    result_id: number;
  },
): EnrichedLiveResult {
  return {
    global_pos: null,
    local_pos: null,
    best: 0,
    average: 0,
    single_record_tag: null,
    average_record_tag: null,
    advancing: false,
    advancing_questionable: false,
    last_attempt_entered_at: null,
    event_id: "333",
    attempts: [],
    round_wcif_id: "333-r1",
    stateSingleRecord: null,
    stateAverageRecord: null,
    ...partial,
  };
}

function competitor(id: number, name: string): EnrichedLiveCompetitor {
  return {
    id,
    user_id: id,
    registrant_id: id,
    name,
    country_iso2: "MX",
    wca_id: null,
    stateId: null,
    stateName: null,
  };
}

describe("dual rounds", () => {
  it("extracts linked sibling ids from WCIF", () => {
    const map = extractLinkedRoundIdsByRound({
      events: [
        {
          rounds: [
            { id: "333-r1", linkedRounds: ["333-r1", "333-r2"] },
            { id: "333-r2", linkedRounds: ["333-r1", "333-r2"] },
            { id: "222-r1", linkedRounds: null },
          ],
        },
      ],
    });
    expect(map.get("333-r1")).toEqual(["333-r2"]);
    expect(map.get("333-r2")).toEqual(["333-r1"]);
    expect(siblingLinkedRoundId("333-r1", map)).toBe("333-r2");
    expect(siblingLinkedRoundId("222-r1", map)).toBeNull();
  });

  it("prefers the active row when it has attempts", () => {
    const active = result({
      registration_id: 1,
      result_id: 10,
      best: 1000,
      attempts: [{ attempt_number: 1, value: 1000 }],
      local_pos: 1,
      global_pos: 2,
    });
    const sibling = result({
      registration_id: 1,
      result_id: 11,
      best: 900,
      attempts: [{ attempt_number: 1, value: 900 }],
      local_pos: 1,
      global_pos: 2,
    });
    expect(preferDualResult(active, sibling)?.result_id).toBe(10);
  });

  it("merges competitors from both rounds sorted by global_pos", () => {
    const merged = mergeDualRoundResults({
      activeRoundId: "333-r1",
      activeResults: [
        result({
          registration_id: 1,
          result_id: 1,
          local_pos: 1,
          global_pos: 2,
          best: 1200,
          attempts: [{ attempt_number: 1, value: 1200 }],
        }),
      ],
      activeCompetitors: [competitor(1, "Ana")],
      siblingResults: [
        result({
          registration_id: 2,
          result_id: 2,
          local_pos: 1,
          global_pos: 1,
          best: 1100,
          attempts: [{ attempt_number: 1, value: 1100 }],
          round_wcif_id: "333-r2",
        }),
      ],
      siblingCompetitors: [competitor(2, "Beto")],
    });

    expect(merged.results.map((r) => r.registration_id)).toEqual([2, 1]);
    expect(merged.competitors).toHaveLength(2);
  });

  it("detects a dual round from a first round without advancement", () => {
    const map = extractLinkedRoundIdsByRound({
      id: "Foo2026",
      events: [
        {
          rounds: [
            { id: "555bf-r1", advancementCondition: null },
            { id: "555bf-r2", advancementCondition: null },
          ],
        },
        {
          rounds: [
            { id: "333-r1", advancementCondition: { type: "ranking" } },
            { id: "333-r2", advancementCondition: null },
          ],
        },
      ],
    });
    expect(map.get("555bf-r1")).toEqual(["555bf-r2"]);
    expect(map.get("555bf-r2")).toEqual(["555bf-r1"]);
    expect(map.has("333-r1")).toBe(false);
  });

  it("never detects dual rounds before 2026", () => {
    const map = extractLinkedRoundIdsByRound({
      id: "Foo2025",
      events: [
        {
          rounds: [
            { id: "555bf-r1", advancementCondition: null },
            { id: "555bf-r2", advancementCondition: null },
          ],
        },
      ],
    });
    expect(map.size).toBe(0);
  });

  it("keeps each competitor's better round when a format is given", () => {
    const merged = mergeDualRoundResults({
      activeRoundId: "555bf-r2",
      format: "3",
      activeResults: [
        result({
          registration_id: 1,
          result_id: 1,
          local_pos: 3,
          global_pos: 1,
          best: -1,
          attempts: [{ attempt_number: 1, value: -1 }],
        }),
      ],
      activeCompetitors: [competitor(1, "Ana")],
      siblingResults: [
        result({
          registration_id: 1,
          result_id: 2,
          local_pos: 1,
          global_pos: 1,
          best: 43421,
          attempts: [{ attempt_number: 1, value: 43421 }],
        }),
      ],
      siblingCompetitors: [competitor(1, "Ana")],
    });
    expect(merged.results[0]?.best).toBe(43421);
  });

  it("detects dual ranks from live results when WCIF links are gone", () => {
    expect(
      resultsLookDual([
        { local_pos: 4, global_pos: 5 },
        { local_pos: 1, global_pos: 1 },
      ]),
    ).toBe(true);
    expect(resultsLookDual([{ local_pos: 1, global_pos: 1 }])).toBe(false);
  });

  it("infers sibling as the other of the first two event rounds", () => {
    const ids = ["333-r1", "333-r2", "333-r3", "222-r1"];
    expect(inferDualSiblingRoundId("333-r1", ids)).toBe("333-r2");
    expect(inferDualSiblingRoundId("333-r2", ids)).toBe("333-r1");
    expect(inferDualSiblingRoundId("333-r3", ids)).toBeNull();
  });

  it("resolves Enguasados-shaped duals via live ranks when WCIF has advancement", () => {
    expect(
      resolveLinkedRoundId({
        roundId: "333-r2",
        wcifLinkedRoundId: null,
        allRoundIds: ["333-r1", "333-r2", "333-r3"],
        results: [{ local_pos: 4, global_pos: 5 }],
      }),
    ).toBe("333-r1");
    expect(
      resolveLinkedRoundId({
        roundId: "333-r3",
        wcifLinkedRoundId: null,
        allRoundIds: ["333-r1", "333-r2", "333-r3"],
        results: [{ local_pos: 1, global_pos: 1 }],
      }),
    ).toBeNull();
  });

  it("builds stacked combined rows sorted by global place", () => {
    const stacked = buildCombinedDualRows({
      format: "a",
      activeResults: [
        result({
          registration_id: 1,
          result_id: 10,
          local_pos: 1,
          global_pos: 2,
          best: 1100,
          average: 1200,
          attempts: [{ attempt_number: 1, value: 1100 }],
          round_wcif_id: "333-r2",
        }),
      ],
      activeCompetitors: [competitor(1, "Ana")],
      siblingResults: [
        result({
          registration_id: 1,
          result_id: 11,
          local_pos: 2,
          global_pos: 2,
          best: 1300,
          average: 1400,
          attempts: [{ attempt_number: 1, value: 1300 }],
          round_wcif_id: "333-r1",
        }),
        result({
          registration_id: 2,
          result_id: 12,
          local_pos: 1,
          global_pos: 1,
          best: 1000,
          average: 1050,
          attempts: [{ attempt_number: 1, value: 1000 }],
          round_wcif_id: "333-r1",
        }),
      ],
      siblingCompetitors: [competitor(1, "Ana"), competitor(2, "Beto")],
    });

    expect(stacked.rows.map((row) => row.registrationId)).toEqual([2, 1, 1]);
    expect(stacked.rows[0]?.isFirstInGroup).toBe(true);
    expect(stacked.rows[1]?.isFirstInGroup).toBe(true);
    expect(stacked.rows[2]?.isFirstInGroup).toBe(false);
    expect(stacked.rows[1]?.result.round_wcif_id).toBe("333-r2");
    expect(stacked.rows[2]?.result.round_wcif_id).toBe("333-r1");
  });
});
