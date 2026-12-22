import { describe, expect, it } from "vitest";
import {
  birthdatesByRegistrantId,
  genderByRegistrantId,
  localDateFromIso,
  parsePodiumQuery,
  podiumInclude,
} from "./podium-filters";
import type { EnrichedLiveCompetitor } from "./types";

function competitor(registrantId: number): EnrichedLiveCompetitor {
  return {
    id: registrantId,
    user_id: registrantId,
    registrant_id: registrantId,
    name: `Competitor ${registrantId}`,
    country_iso2: "MX",
    wca_id: null,
    stateId: null,
    stateName: null,
  };
}

describe("parsePodiumQuery", () => {
  it("defaults to the general podium", () => {
    expect(parsePodiumQuery(new URLSearchParams())).toEqual({
      ok: true,
      variant: { kind: "general" },
    });
  });

  it("accepts the female podium", () => {
    expect(parsePodiumQuery(new URLSearchParams("podium=female"))).toEqual({
      ok: true,
      variant: { kind: "female" },
    });
  });

  it("reads an age range", () => {
    expect(
      parsePodiumQuery(new URLSearchParams("podium=age&minAge=10&maxAge=12")),
    ).toEqual({ ok: true, variant: { kind: "age", minAge: 10, maxAge: 12 } });
  });

  it("rejects ages that are missing, non-numeric, reversed, or above 120", () => {
    for (const query of [
      "podium=age",
      "podium=age&minAge=10",
      "podium=age&minAge=abc&maxAge=12",
      "podium=age&minAge=12&maxAge=10",
      "podium=age&minAge=10&maxAge=121",
      "podium=age&minAge=-1&maxAge=5",
    ]) {
      expect(parsePodiumQuery(new URLSearchParams(query)).ok).toBe(false);
    }
  });

  it("rejects unknown podium variants", () => {
    expect(parsePodiumQuery(new URLSearchParams("podium=kids")).ok).toBe(false);
  });
});

describe("WCIF lookups", () => {
  it("maps registrant ids to gender from the public WCIF", () => {
    const wcif = {
      persons: [
        { registrantId: 1, gender: "f" },
        { registrantId: 2, gender: "m" },
        { registrantId: null, gender: "f" },
        { registrantId: 3, gender: null },
      ],
    };
    expect(genderByRegistrantId(wcif)).toEqual(
      new Map([
        [1, "f"],
        [2, "m"],
      ]),
    );
  });

  it("keeps only well-formed birthdates from the authorized WCIF", () => {
    const wcif = {
      persons: [
        { registrantId: 1, birthdate: "2014-06-01" },
        { registrantId: 2, birthdate: "06/01/2014" },
        { registrantId: 3 },
        { registrantId: null, birthdate: "2014-06-01" },
      ],
    };
    expect(birthdatesByRegistrantId(wcif)).toEqual(
      new Map([[1, "2014-06-01"]]),
    );
  });

  it("returns empty maps for a missing WCIF", () => {
    expect(genderByRegistrantId(null)).toEqual(new Map());
    expect(birthdatesByRegistrantId(undefined)).toEqual(new Map());
  });
});

describe("podiumInclude", () => {
  it("keeps only female competitors", () => {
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

  it("keeps competitors whose age on the reference date is in range", () => {
    const include = podiumInclude(
      {
        kind: "age",
        minAge: 10,
        maxAge: 12,
        birthdates: new Map([
          [1, "2014-06-01"], // 12 on 2026-12-31
          [2, "2015-01-01"], // 11
          [3, "2013-01-01"], // 13
        ]),
        referenceDate: new Date(2026, 11, 31),
      },
      null,
    );
    expect(include(competitor(1))).toBe(true);
    expect(include(competitor(2))).toBe(true);
    expect(include(competitor(3))).toBe(false);
    expect(include(competitor(4))).toBe(false);
    expect(include(null)).toBe(false);
  });
});

describe("localDateFromIso", () => {
  it("returns a local calendar day and rejects other formats", () => {
    expect(localDateFromIso("2026-12-31")).toEqual(new Date(2026, 11, 31));
    expect(localDateFromIso("31/12/2026")).toBeNull();
  });
});
