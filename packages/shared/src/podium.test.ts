import { describe, expect, it } from "vitest";
import {
  competitionPlaces,
  competitionYearFromIso,
  dedupeByPersonBestPlace,
  isValidAgeRange,
  localDateFromIso,
  newcomerCandidateWcaIds,
  parsePodiumQuery,
  podiumPredicate,
  podiumReferenceDate,
  selectPodium,
  serializePodiumQuery,
  type PodiumVariant,
} from "./podium";

describe("parsePodiumQuery", () => {
  it("defaults to the general podium", () => {
    expect(parsePodiumQuery(new URLSearchParams())).toEqual({
      ok: true,
      variant: { kind: "general" },
    });
  });

  it("accepts female and newcomer podiums with an optional round", () => {
    expect(parsePodiumQuery(new URLSearchParams("podium=female"))).toEqual({
      ok: true,
      variant: { kind: "female", round: "final" },
    });
    expect(
      parsePodiumQuery(new URLSearchParams("podium=newcomer&round=first")),
    ).toEqual({
      ok: true,
      variant: { kind: "newcomer", round: "first" },
    });
  });

  it("reads an age range", () => {
    expect(
      parsePodiumQuery(
        new URLSearchParams("podium=age&minAge=10&maxAge=12&round=first"),
      ),
    ).toEqual({
      ok: true,
      variant: { kind: "age", minAge: 10, maxAge: 12, round: "first" },
    });
  });

  it("rejects invalid rounds, variants and ages", () => {
    for (const query of [
      "podium=female&round=semi",
      "podium=kids",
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
});

describe("serializePodiumQuery", () => {
  it("round-trips through parsePodiumQuery", () => {
    const variants: PodiumVariant[] = [
      { kind: "general" },
      { kind: "female", round: "final" },
      { kind: "newcomer", round: "first" },
      { kind: "age", minAge: 8, maxAge: 12, round: "final" },
    ];
    for (const variant of variants) {
      const query = serializePodiumQuery(variant);
      expect(parsePodiumQuery(new URLSearchParams(query))).toEqual({
        ok: true,
        variant,
      });
    }
    expect(serializePodiumQuery({ kind: "general" })).toBe("");
  });
});

describe("isValidAgeRange", () => {
  it("accepts integers from 0 to 120 in order", () => {
    expect(isValidAgeRange(0, 120)).toBe(true);
    expect(isValidAgeRange(10, 10)).toBe(true);
    expect(isValidAgeRange(12, 10)).toBe(false);
    expect(isValidAgeRange(-1, 10)).toBe(false);
    expect(isValidAgeRange(10, 121)).toBe(false);
    expect(isValidAgeRange(1.5, 10)).toBe(false);
    expect(isValidAgeRange(null, 10)).toBe(false);
  });
});

describe("dates", () => {
  it("parses local calendar days and competition years", () => {
    expect(localDateFromIso("2026-12-31")).toEqual(new Date(2026, 11, 31));
    expect(localDateFromIso("31/12/2026")).toBeNull();
    expect(podiumReferenceDate(null)).toBeNull();
    expect(podiumReferenceDate("2026-01-02")).toEqual(new Date(2026, 0, 2));
    expect(competitionYearFromIso("2026-05-01")).toBe(2026);
    expect(competitionYearFromIso(undefined)).toBeNull();
  });
});

describe("podiumPredicate", () => {
  const person = (
    registrantId: number,
    overrides: {
      gender?: string;
      wcaId?: string | null;
      country?: string;
    } = {},
  ) => ({
    registrantId,
    gender: overrides.gender ?? "m",
    wcaId: overrides.wcaId ?? null,
    countryIso2: overrides.country ?? "MX",
  });

  it("accepts everyone with empty criteria, except unregistered people", () => {
    const include = podiumPredicate({});
    expect(include(person(1))).toBe(true);
    expect(include({ registrantId: null })).toBe(false);
    expect(include(null)).toBe(false);
  });

  it("combines gender and country", () => {
    const include = podiumPredicate({ gender: "f", country: "MX" });
    expect(include(person(1, { gender: "f" }))).toBe(true);
    expect(include(person(2, { gender: "f", country: "US" }))).toBe(false);
    expect(include(person(3))).toBe(false);
    expect(podiumPredicate({ country: null })(person(1))).toBe(false);
  });

  it("keeps newcomers, including same-year IDs that did not compete before", () => {
    const include = podiumPredicate({
      newcomer: {
        competitionYear: 2026,
        returningWcaIds: new Set(["2026BACK01"]),
      },
    });
    expect(include(person(1))).toBe(true);
    expect(include(person(2, { wcaId: "2026NEWW01" }))).toBe(true);
    expect(include(person(3, { wcaId: "2026BACK01" }))).toBe(false);
    expect(include(person(4, { wcaId: "2019OLDD01" }))).toBe(false);
    expect(
      podiumPredicate({ newcomer: {} })(person(5, { wcaId: "2026NEWW01" })),
    ).toBe(false);
  });

  it("lists same-year WCA IDs as newcomer candidates", () => {
    expect(
      newcomerCandidateWcaIds(
        ["2026NEWW01", null, "2019OLDD01", "2026NEWW01"],
        2026,
      ),
    ).toEqual(["2026NEWW01"]);
  });

  it("keeps people whose age on the reference date is in range", () => {
    const include = podiumPredicate({
      age: {
        min: 10,
        max: 12,
        birthdates: new Map([
          [1, "2014-06-01"],
          [2, "2015-01-01"],
          [3, "2013-01-01"],
        ]),
        referenceDate: new Date(2026, 11, 31),
      },
    });
    expect(include(person(1))).toBe(true);
    expect(include(person(2))).toBe(true);
    expect(include(person(3))).toBe(false);
    expect(include(person(4))).toBe(false);
  });
});

describe("competitionPlaces", () => {
  it("gives tied rows the same place and skips the next", () => {
    const rows = [30, 10, 20, 20];
    const places = competitionPlaces(rows, (a, b) => a - b);
    expect(rows.map((row) => places.get(row))).toEqual([4, 1, 2, 2]);
  });
});

describe("selectPodium", () => {
  type Row = { id: string; place: number | null; ok?: boolean; f?: boolean };
  const ids = (selection: { row: Row; place: number }[]) =>
    selection.map((s) => `${s.place}${s.row.id}`);

  it("keeps official places and every tied bronze", () => {
    const rows: Row[] = [
      { id: "a", place: 1 },
      { id: "b", place: 2 },
      { id: "c", place: 3 },
      { id: "d", place: 3 },
      { id: "e", place: 5 },
      { id: "f", place: null },
    ];
    expect(ids(selectPodium(rows, { place: (r) => r.place }))).toEqual([
      "1a",
      "2b",
      "3c",
      "3d",
    ]);
  });

  it("re-ranks the accepted rows and keeps their ties", () => {
    const rows: Row[] = [
      { id: "a", place: 1 },
      { id: "b", place: 2, f: true },
      { id: "c", place: 4, f: true },
      { id: "d", place: 4, f: true },
      { id: "e", place: 6, f: true },
    ];
    expect(
      ids(
        selectPodium(rows, {
          place: (r) => r.place,
          include: (r) => r.f === true,
        }),
      ),
    ).toEqual(["1b", "2c", "2d"]);
  });

  it("drops invalid rows", () => {
    const rows: Row[] = [
      { id: "a", place: 1, ok: false },
      { id: "b", place: 2, ok: true },
    ];
    expect(
      ids(
        selectPodium(rows, {
          place: (r) => r.place,
          isValid: (r) => r.ok === true,
          rerank: true,
        }),
      ),
    ).toEqual(["1b"]);
  });
});

describe("dedupeByPersonBestPlace", () => {
  it("keeps the better place, then the better single", () => {
    const rows = [
      { person: "a", place: 3, best: 900 },
      { person: "a", place: 1, best: 950 },
      { person: "b", place: 2, best: 1000 },
      { person: "b", place: 2, best: 990 },
    ];
    expect(
      dedupeByPersonBestPlace(rows, {
        personKey: (r) => r.person,
        place: (r) => r.place,
        best: (r) => r.best,
      }),
    ).toEqual([
      { person: "a", place: 1, best: 950 },
      { person: "b", place: 2, best: 990 },
    ]);
  });
});
