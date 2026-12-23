import { describe, expect, it } from "vitest";
import { podiumInclude } from "./podium-filters";
import type { EnrichedLiveCompetitor } from "./types";

function competitor(
  registrantId: number,
  wcaId: string | null = null,
): EnrichedLiveCompetitor {
  return {
    id: registrantId,
    user_id: registrantId,
    registrant_id: registrantId,
    name: `Competitor ${registrantId}`,
    country_iso2: "MX",
    wca_id: wcaId,
    stateId: null,
    stateName: null,
  };
}

describe("podiumInclude", () => {
  it("keeps only female competitors, using the public WCIF gender", () => {
    const include = podiumInclude(
      { kind: "female" },
      {
        persons: [
          { registrantId: 1, gender: "f" },
          { registrantId: 2, gender: "m" },
        ],
      },
    );
    expect(include(competitor(1))).toBe(true);
    expect(include(competitor(2))).toBe(false);
    expect(include(competitor(3))).toBe(false);
    expect(include(null)).toBe(false);
  });

  it("keeps newcomers, including same-year IDs without earlier results", () => {
    const include = podiumInclude(
      {
        kind: "newcomer",
        competitionYear: 2026,
        returningWcaIds: new Set(["2026BACK01"]),
      },
      null,
    );
    expect(include(competitor(1, null))).toBe(true);
    expect(include(competitor(2, "2026NEWW01"))).toBe(true);
    expect(include(competitor(3, "2026BACK01"))).toBe(false);
    expect(include(competitor(4, "2019OLDD01"))).toBe(false);
    expect(
      podiumInclude({ kind: "newcomer" }, null)(competitor(5, "2024TEST01")),
    ).toBe(false);
  });

  it("keeps competitors whose age on the reference date is in range", () => {
    const include = podiumInclude(
      {
        kind: "age",
        min: 10,
        max: 12,
        birthdates: new Map([
          [1, "2014-06-01"],
          [3, "2013-01-01"],
        ]),
        referenceDate: new Date(2026, 11, 31),
      },
      null,
    );
    expect(include(competitor(1))).toBe(true);
    expect(include(competitor(3))).toBe(false);
    expect(include(competitor(4))).toBe(false);
    expect(include(null)).toBe(false);
  });
});
