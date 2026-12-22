import { describe, expect, it } from "vitest";
import {
  demoteSameDayFemaleRecord,
  demoteSameDayRegionalTags,
  demoteSameDayStateRecord,
  type SameDayReferenceEntry,
} from "./same-day-records";
import type { EnrichedLiveCompetitor, LiveResult } from "./types";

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
    wca_id: null,
    stateId: "JAL",
    stateName: "Jalisco",
    ...overrides,
  };
}

function result(overrides: Partial<LiveResult> = {}): LiveResult {
  return {
    global_pos: 1,
    local_pos: 1,
    registration_id: 1,
    best: 500,
    average: 600,
    single_record_tag: "NR",
    average_record_tag: "NR",
    advancing: false,
    advancing_questionable: false,
    last_attempt_entered_at: null,
    event_id: "333",
    attempts: [],
    result_id: 1,
    round_wcif_id: "333-r1",
    ...overrides,
  };
}

function entry(
  overrides: Partial<SameDayReferenceEntry> = {},
): SameDayReferenceEntry {
  return {
    competitionId: "Other2026",
    eventId: "333",
    dayKey: "2026-03-01",
    type: "single",
    value: 450,
    countryIso2: "MX",
    stateId: "NLE",
    regionalTag: "NR",
    stateRecord: false,
    ...overrides,
  };
}

describe("demoteSameDayFemaleRecord", () => {
  it("demotes FNR when another same-day Mexican female result is strictly better", () => {
    const ref = [
      entry({
        type: "single",
        value: 850,
        countryIso2: "MX",
        gender: "f",
        femaleRecord: "FNR",
      }),
    ];
    expect(
      demoteSameDayFemaleRecord("FNR", "single", 900, "JAL", ref),
    ).toBeNull();
    expect(demoteSameDayFemaleRecord("FNR", "single", 850, "JAL", ref)).toBe(
      "FNR",
    );
  });

  it("demotes FSR only for the same state", () => {
    const ref = [
      entry({
        type: "single",
        value: 950,
        stateId: "NLE",
        gender: "f",
        femaleRecord: "FSR",
      }),
    ];
    expect(demoteSameDayFemaleRecord("FSR", "single", 1000, "JAL", ref)).toBe(
      "FSR",
    );
    expect(
      demoteSameDayFemaleRecord("FSR", "single", 1000, "NLE", ref),
    ).toBeNull();
  });
});

const competitors = new Map([[1, competitor(1)]]);

describe("demoteSameDayRegionalTags", () => {
  it("keeps tags when there is no same-day reference", () => {
    const results = [result()];
    expect(demoteSameDayRegionalTags(results, competitors, [])).toBe(results);
  });

  it("drops the NR when another same-day competition has a better NR", () => {
    const [out] = demoteSameDayRegionalTags([result()], competitors, [entry()]);
    expect(out?.single_record_tag).toBeNull();
    // Only the single is superseded; the average keeps its tag.
    expect(out?.average_record_tag).toBe("NR");
  });

  it("keeps tied records", () => {
    const [out] = demoteSameDayRegionalTags([result()], competitors, [
      entry({ value: 500 }),
    ]);
    expect(out?.single_record_tag).toBe("NR");
  });

  it("ignores worse results and other countries", () => {
    const [out] = demoteSameDayRegionalTags([result()], competitors, [
      entry({ value: 550 }),
      entry({ countryIso2: "US" }),
    ]);
    expect(out?.single_record_tag).toBe("NR");
  });

  it("only compares against tagged results of the same level or higher", () => {
    const [lower] = demoteSameDayRegionalTags(
      [result({ single_record_tag: "WR" })],
      competitors,
      [entry({ regionalTag: "NR" })],
    );
    expect(lower?.single_record_tag).toBe("WR");

    const [higher] = demoteSameDayRegionalTags(
      [result({ single_record_tag: "NR" })],
      competitors,
      [entry({ regionalTag: "WR" })],
    );
    expect(higher?.single_record_tag).toBeNull();
  });
});

describe("demoteSameDayStateRecord", () => {
  it("drops SR when a better same-state candidate exists the same day", () => {
    expect(
      demoteSameDayStateRecord("SR", "single", 500, "JAL", [
        entry({ stateId: "JAL", regionalTag: null, stateRecord: true }),
      ]),
    ).toBeNull();
  });

  it("keeps SR for ties, other states and non-candidates", () => {
    const base = { regionalTag: null, stateRecord: true };
    expect(
      demoteSameDayStateRecord("SR", "single", 450, "JAL", [
        entry({ ...base, stateId: "JAL" }),
      ]),
    ).toBe("SR");
    expect(
      demoteSameDayStateRecord("SR", "single", 500, "JAL", [
        entry({ ...base, stateId: "NLE" }),
      ]),
    ).toBe("SR");
    expect(
      demoteSameDayStateRecord("SR", "single", 500, "JAL", [
        entry({ stateId: "JAL", regionalTag: null, stateRecord: false }),
      ]),
    ).toBe("SR");
    expect(demoteSameDayStateRecord(null, "single", 500, "JAL", [])).toBeNull();
  });
});
