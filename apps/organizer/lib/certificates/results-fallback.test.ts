import { describe, expect, it } from "vitest";
import {
  mapNeonRowsToParticipants,
  mapNeonRowsToPersons,
  mapNeonRowsToPodiums,
  syntheticRegistrantId,
  type NeonCertificateResultRow,
} from "./results-fallback";

function row(
  overrides: Partial<NeonCertificateResultRow> &
    Pick<NeonCertificateResultRow, "eventId" | "personId">,
): NeonCertificateResultRow {
  return {
    personName: overrides.personId,
    gender: "m",
    roundTypeId: "f",
    pos: 1,
    globalPos: 1,
    isDual: false,
    best: 1000,
    average: 1200,
    formatId: "a",
    ...overrides,
  };
}

describe("syntheticRegistrantId", () => {
  it("is stable and positive", () => {
    expect(syntheticRegistrantId("2015LOPE01")).toBe(
      syntheticRegistrantId("2015LOPE01"),
    );
    expect(syntheticRegistrantId("2015LOPE01")).toBeGreaterThan(0);
  });
});

describe("mapNeonRowsToPodiums", () => {
  it("builds top-3 podium places using average for Ao5", () => {
    const podiums = mapNeonRowsToPodiums([
      row({
        eventId: "333",
        personId: "2015GOLD01",
        personName: "Gold",
        globalPos: 1,
        best: 900,
        average: 1000,
      }),
      row({
        eventId: "333",
        personId: "2016SILV01",
        personName: "Silver",
        globalPos: 2,
        pos: 2,
        best: 950,
        average: 1100,
      }),
      row({
        eventId: "333",
        personId: "2017BRON01",
        personName: "Bronze",
        globalPos: 3,
        pos: 3,
        best: 980,
        average: 1200,
      }),
      row({
        eventId: "333",
        personId: "2018FOUR01",
        personName: "Fourth",
        globalPos: 4,
        pos: 4,
        best: 990,
        average: 1300,
      }),
    ]);

    expect(podiums).toEqual([
      { name: "Gold", place: 1, event: "333", result: 1000 },
      { name: "Silver", place: 2, event: "333", result: 1100 },
      { name: "Bronze", place: 3, event: "333", result: 1200 },
    ]);
  });

  it("uses best for best-of formats and skips DNF", () => {
    const podiums = mapNeonRowsToPodiums([
      row({
        eventId: "333bf",
        personId: "2015BLIN01",
        personName: "Blind",
        formatId: "3",
        globalPos: 1,
        best: 2500,
        average: -1,
      }),
      row({
        eventId: "333bf",
        personId: "2016DNFS01",
        personName: "DNF",
        formatId: "3",
        globalPos: 2,
        best: -1,
        average: -1,
      }),
    ]);

    expect(podiums).toEqual([
      { name: "Blind", place: 1, event: "333bf", result: 2500 },
    ]);
  });

  it("filters female podiums by gender", () => {
    const podiums = mapNeonRowsToPodiums(
      [
        row({
          eventId: "222",
          personId: "2015FEME01",
          personName: "Ana",
          gender: "f",
          globalPos: 1,
          average: 500,
        }),
        row({
          eventId: "222",
          personId: "2015MALE01",
          personName: "Beto",
          gender: "m",
          globalPos: 1,
          average: 400,
        }),
      ],
      { gender: "f" },
    );

    expect(podiums).toEqual([
      { name: "Ana", place: 1, event: "222", result: 500 },
    ]);
  });

  it("ranks female podiums among women only", () => {
    const rows = [1, 2, 3, 4, 5].map((place) =>
      row({
        eventId: "333",
        personId: `2015P${place}`,
        gender: place <= 3 ? "m" : "f",
        globalPos: place,
        pos: place,
        average: 1000 + place,
      }),
    );

    expect(mapNeonRowsToPodiums(rows, { gender: "f" })).toEqual([
      { name: "2015P4", place: 1, event: "333", result: 1004 },
      { name: "2015P5", place: 2, event: "333", result: 1005 },
    ]);
  });

  it("keeps the better place of a competitor listed in both dual rounds", () => {
    const podiums = mapNeonRowsToPodiums([
      row({ eventId: "333", personId: "A", isDual: true, globalPos: 2 }),
      row({ eventId: "333", personId: "A", isDual: true, globalPos: 1 }),
      row({ eventId: "333", personId: "B", isDual: true, globalPos: 2 }),
    ]);

    expect(podiums.map((p) => [p.name, p.place])).toEqual([
      ["A", 1],
      ["B", 2],
    ]);
  });

  it("uses the first round of each event when round is first", () => {
    const podiums = mapNeonRowsToPodiums(
      [
        row({
          eventId: "333",
          personId: "2015FEME01",
          personName: "Ana",
          gender: "f",
          roundTypeId: "1",
          globalPos: 2,
          average: 1100,
        }),
        row({
          eventId: "333",
          personId: "2015FEME02",
          personName: "Carla",
          gender: "f",
          roundTypeId: "1",
          globalPos: 1,
          average: 1000,
        }),
        row({
          eventId: "333",
          personId: "2015FEME01",
          personName: "Ana",
          gender: "f",
          roundTypeId: "f",
          globalPos: 1,
          average: 900,
        }),
        row({
          eventId: "333bf",
          personId: "2015FEME01",
          personName: "Ana",
          gender: "f",
          roundTypeId: "f",
          formatId: "3",
          globalPos: 1,
          best: 2500,
          average: -1,
        }),
      ],
      { gender: "f", round: "first" },
    );

    expect(podiums).toEqual([
      { name: "Carla", place: 1, event: "333", result: 1000 },
      { name: "Ana", place: 2, event: "333", result: 1100 },
      { name: "Ana", place: 1, event: "333bf", result: 2500 },
    ]);
  });
});

describe("mapNeonRowsToParticipants", () => {
  it("keeps the latest round per event", () => {
    const participants = mapNeonRowsToParticipants([
      row({
        eventId: "333",
        personId: "2015LOPE01",
        personName: "López",
        roundTypeId: "1",
        globalPos: 10,
        average: 2000,
      }),
      row({
        eventId: "333",
        personId: "2015LOPE01",
        personName: "López",
        roundTypeId: "f",
        globalPos: 3,
        average: 1500,
      }),
      row({
        eventId: "222",
        personId: "2015LOPE01",
        personName: "López",
        roundTypeId: "f",
        globalPos: 5,
        average: 400,
      }),
    ]);

    expect(participants).toHaveLength(1);
    expect(participants[0]).toMatchObject({
      name: "López",
      wcaId: "2015LOPE01",
      registrantId: syntheticRegistrantId("2015LOPE01"),
    });
    expect(participants[0]!.results).toEqual([
      { event: "333", average: 1500, ranking: 3 },
      { event: "222", average: 400, ranking: 5 },
    ]);
  });
});

describe("mapNeonRowsToPersons", () => {
  it("builds registered persons with event ids", () => {
    const persons = mapNeonRowsToPersons([
      row({
        eventId: "333",
        personId: "2015LOPE01",
        personName: "López",
        gender: "m",
      }),
      row({
        eventId: "222",
        personId: "2015LOPE01",
        personName: "López",
        gender: "m",
      }),
    ]);

    expect(persons).toHaveLength(1);
    expect(persons[0]).toMatchObject({
      name: "López",
      wcaId: "2015LOPE01",
      registrantId: syntheticRegistrantId("2015LOPE01"),
      gender: "m",
    });
    expect(persons[0]!.registration?.eventIds.sort()).toEqual(["222", "333"]);
  });
});
