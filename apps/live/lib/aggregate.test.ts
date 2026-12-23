import { describe, expect, it } from "vitest";
import {
  buildLivePodiumGroups,
  buildLiveRecordEntries,
  filterLivePersonResults,
  finalRoundIds,
  roundsWorthFetching,
} from "./aggregate";
import type {
  EnrichedLiveCompetitor,
  EnrichedLiveResult,
  EnrichedLiveRoundDetails,
} from "./types";

function competitor(
  overrides: Partial<EnrichedLiveCompetitor> &
    Pick<EnrichedLiveCompetitor, "id">,
): EnrichedLiveCompetitor {
  return {
    user_id: 1,
    registrant_id: overrides.id,
    name: "Ada Lovelace",
    country_iso2: "MX",
    wca_id: "2015ADAM01",
    stateId: "CMX",
    stateName: "Ciudad de México",
    ...overrides,
  };
}

function result(
  overrides: Partial<EnrichedLiveResult> &
    Pick<EnrichedLiveResult, "registration_id" | "result_id">,
): EnrichedLiveResult {
  return {
    global_pos: 1,
    local_pos: 1,
    best: 1000,
    average: 1200,
    single_record_tag: null,
    average_record_tag: null,
    advancing: false,
    advancing_questionable: false,
    last_attempt_entered_at: null,
    event_id: "333",
    attempts: [{ attempt_number: 1, value: 1000 }],
    round_wcif_id: "333-r1",
    stateSingleRecord: null,
    stateAverageRecord: null,
    ...overrides,
  };
}

function round(
  overrides: Partial<EnrichedLiveRoundDetails> &
    Pick<EnrichedLiveRoundDetails, "id">,
): EnrichedLiveRoundDetails {
  return {
    format: "a",
    state: "locked",
    round_id: 1,
    competitors: [],
    results: [],
    scoretakingSoftware: "internal",
    competitionName: "Foo 2026",
    ...overrides,
  };
}

describe("live aggregate helpers", () => {
  it("selects final round ids", () => {
    expect(
      finalRoundIds([{ id: "333-r1" }, { id: "333-r2" }, { id: "222-r1" }]),
    ).toEqual(["333-r2", "222-r1"]);
  });

  it("builds podium groups from settled finals only", () => {
    const final = round({
      id: "333-r2",
      competitors: [
        competitor({ id: 1, name: "Gold" }),
        competitor({ id: 2, name: "Silver", wca_id: "2016SILV01" }),
        competitor({ id: 3, name: "Bronze", wca_id: "2017BRON01" }),
      ],
      results: [
        result({
          registration_id: 1,
          result_id: 11,
          global_pos: 1,
          local_pos: 1,
        }),
        result({
          registration_id: 2,
          result_id: 12,
          global_pos: 2,
          local_pos: 2,
          best: 1100,
        }),
        result({
          registration_id: 3,
          result_id: 13,
          global_pos: 3,
          local_pos: 3,
          best: 1200,
        }),
        result({
          registration_id: 4,
          result_id: 14,
          global_pos: 4,
          local_pos: 4,
          best: 1300,
        }),
      ],
    });

    const groups = buildLivePodiumGroups([final], ["333-r1", "333-r2"]);
    expect(groups).toHaveLength(1);
    expect(groups[0]?.entries.map((e) => e.place)).toEqual([1, 2, 3]);
    expect(groups[0]?.entries[0]?.competitor?.name).toBe("Gold");
  });

  it("keeps competitors tied for bronze and orders events by WCA order", () => {
    const pyra = round({
      id: "pyram-r1",
      competitors: [competitor({ id: 5 })],
      results: [
        result({ registration_id: 5, result_id: 50, event_id: "pyram" }),
      ],
    });
    const final = round({
      id: "333-r1",
      competitors: [1, 2, 3, 4].map((id) => competitor({ id })),
      results: [1, 2, 3, 3].map((place, index) =>
        result({
          registration_id: index + 1,
          result_id: index + 1,
          global_pos: place,
          local_pos: place,
        }),
      ),
    });

    const groups = buildLivePodiumGroups([pyra, final], ["pyram-r1", "333-r1"]);
    expect(groups.map((g) => g.eventId)).toEqual(["333", "pyram"]);
    expect(groups[0]?.entries.map((e) => e.place)).toEqual([1, 2, 3, 3]);
  });

  it("skips finals with pending places", () => {
    const final = round({
      id: "222-r1",
      results: [
        result({
          registration_id: 1,
          result_id: 1,
          global_pos: 1,
          local_pos: 1,
          event_id: "222",
        }),
        result({
          registration_id: 2,
          result_id: 2,
          global_pos: null,
          local_pos: null,
          event_id: "222",
        }),
      ],
    });

    expect(buildLivePodiumGroups([final], ["222-r1"])).toEqual([]);
  });

  it("collects regional and state record breaks", () => {
    const enriched = round({
      id: "333-r1",
      competitors: [competitor({ id: 10 })],
      results: [
        result({
          registration_id: 10,
          result_id: 100,
          single_record_tag: "NR",
          stateAverageRecord: "SR",
          average: 1500,
        }),
      ],
    });

    const records = buildLiveRecordEntries([enriched]);
    expect(records).toHaveLength(2);
    expect(records.map((r) => r.sortTag)).toEqual(["NR", "SR"]);
    expect(records[0]?.resultType).toBe("single");
    expect(records[1]?.resultType).toBe("average");
  });

  it("filters person results by wca id or registrant id", () => {
    const enriched = round({
      id: "333-r1",
      competitors: [
        competitor({ id: 5, registrant_id: 5, wca_id: "2015ADAM01" }),
        competitor({
          id: 6,
          registrant_id: 6,
          wca_id: "2016OTHE01",
          name: "Other",
        }),
      ],
      results: [
        result({ registration_id: 5, result_id: 50 }),
        result({ registration_id: 6, result_id: 60 }),
      ],
    });

    expect(
      filterLivePersonResults([enriched], { wcaId: "2015ADAM01" }),
    ).toHaveLength(1);
    expect(
      filterLivePersonResults([enriched], { registrantId: 6 })[0]?.competitor
        ?.name,
    ).toBe("Other");
    expect(filterLivePersonResults([enriched], {})).toEqual([]);

    const withLaterRound = filterLivePersonResults(
      [enriched],
      { wcaId: "2015ADAM01" },
      ["333-r1", "333-r2"],
    )[0];
    expect(withLaterRound?.isFinal).toBe(false);
    expect(withLaterRound?.hasPendingPlaces).toBe(false);
    expect(withLaterRound?.isFinished).toBe(true);

    const asOnlyRound = filterLivePersonResults(
      [
        round({
          id: "333-r1",
          state: "open",
          completed_competitors: 0,
          total_competitors: 8,
          competitors: [
            competitor({ id: 5, registrant_id: 5, wca_id: "2015ADAM01" }),
          ],
          results: [
            result({
              registration_id: 5,
              result_id: 50,
              local_pos: null,
              global_pos: null,
            }),
          ],
        }),
      ],
      { wcaId: "2015ADAM01" },
      ["333-r1"],
    )[0];
    expect(asOnlyRound?.isFinal).toBe(true);
    expect(asOnlyRound?.hasPendingPlaces).toBe(true);
    expect(asOnlyRound?.isFinished).toBe(false);
  });

  it("picks rounds that have results worth fetching", () => {
    expect(
      roundsWorthFetching([
        { id: "333-r1", state: "open", completed_competitors: 0 },
        { id: "333-r2", state: "open", completed_competitors: 3 },
        { id: "222-r1", state: "locked", completed_competitors: null },
      ]),
    ).toEqual(["333-r2", "222-r1"]);
  });
});

describe("buildLivePodiumGroups with a competitor filter", () => {
  function filteredFinal() {
    return round({
      id: "333-r2",
      competitors: [
        competitor({ id: 1, name: "Ana", stateId: "JAL" }),
        competitor({ id: 2, name: "Beto", stateId: "CMX" }),
        competitor({ id: 3, name: "Carla", stateId: "JAL" }),
        competitor({ id: 4, name: "Dani", stateId: "NLE" }),
      ],
      results: [
        result({
          registration_id: 1,
          result_id: 1,
          global_pos: 1,
          local_pos: 1,
        }),
        result({
          registration_id: 2,
          result_id: 2,
          global_pos: 2,
          local_pos: 2,
        }),
        result({
          registration_id: 3,
          result_id: 3,
          global_pos: 3,
          local_pos: 3,
        }),
        result({
          registration_id: 4,
          result_id: 4,
          global_pos: 4,
          local_pos: 4,
        }),
      ],
    });
  }

  it("re-ranks the accepted competitors from first place", () => {
    const groups = buildLivePodiumGroups(
      [filteredFinal()],
      ["333-r1", "333-r2"],
      new Map(),
      (c) => c?.stateId === "JAL",
    );

    expect(groups).toHaveLength(1);
    expect(
      groups[0]?.entries.map((e) => [e.place, e.competitor?.name]),
    ).toEqual([
      [1, "Ana"],
      [2, "Carla"],
    ]);
  });

  it("gives tied results the same place and drops anyone past third", () => {
    const tied = round({
      id: "333-r2",
      competitors: [
        competitor({ id: 1, name: "Ana" }),
        competitor({ id: 2, name: "Beto" }),
        competitor({ id: 3, name: "Carla" }),
        competitor({ id: 4, name: "Dani" }),
      ],
      results: [
        result({
          registration_id: 1,
          result_id: 1,
          global_pos: 1,
          local_pos: 1,
        }),
        result({
          registration_id: 2,
          result_id: 2,
          global_pos: 2,
          local_pos: 2,
        }),
        result({
          registration_id: 3,
          result_id: 3,
          global_pos: 2,
          local_pos: 2,
        }),
        result({
          registration_id: 4,
          result_id: 4,
          global_pos: 4,
          local_pos: 4,
        }),
      ],
    });

    const groups = buildLivePodiumGroups(
      [tied],
      ["333-r1", "333-r2"],
      new Map(),
      () => true,
    );

    expect(groups[0]?.entries.map((e) => e.place)).toEqual([1, 2, 2]);
  });

  it("omits the event when no accepted competitor has a result", () => {
    const groups = buildLivePodiumGroups(
      [filteredFinal()],
      ["333-r1", "333-r2"],
      new Map(),
      () => false,
    );

    expect(groups).toEqual([]);
  });

  it("keeps official places when no filter is given", () => {
    const groups = buildLivePodiumGroups(
      [filteredFinal()],
      ["333-r1", "333-r2"],
    );

    expect(groups[0]?.entries.map((e) => e.place)).toEqual([1, 2, 3]);
  });
});
