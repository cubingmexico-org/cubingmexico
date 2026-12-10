import { describe, expect, it } from "vitest";
import {
  competitorPersonId,
  parseCompetitorPersonId,
  selectionPersonId,
} from "./competitor-person-id";

describe("competitorPersonId", () => {
  it("prefers WCA ID when present", () => {
    expect(
      competitorPersonId({
        name: "Ada",
        wcaId: "2015AAAA01",
        registrantId: 7,
        wcaUserId: null,
        countryIso2: "MX",
        eventIds: [],
        stateId: null,
        stateName: null,
      }),
    ).toBe("2015AAAA01");
  });

  it("falls back to registrant slug", () => {
    expect(
      competitorPersonId({
        name: "Ada",
        wcaId: null,
        registrantId: 7,
        wcaUserId: null,
        countryIso2: "MX",
        eventIds: [],
        stateId: null,
        stateName: null,
      }),
    ).toBe("r-7");
  });
});

describe("parseCompetitorPersonId", () => {
  it("parses WCA IDs", () => {
    expect(parseCompetitorPersonId("2015AAAA01")).toEqual({
      wcaId: "2015AAAA01",
      registrantId: null,
    });
  });

  it("parses registrant slugs", () => {
    expect(parseCompetitorPersonId("r-42")).toEqual({
      wcaId: null,
      registrantId: 42,
    });
  });

  it("rejects empty and invalid registrant slugs", () => {
    expect(parseCompetitorPersonId("")).toEqual({
      wcaId: null,
      registrantId: null,
    });
    expect(parseCompetitorPersonId("r-0")).toEqual({
      wcaId: null,
      registrantId: null,
    });
  });
});

describe("selectionPersonId", () => {
  it("builds the URL segment from a selection", () => {
    expect(selectionPersonId({ wcaId: "2015AAAA01", registrantId: null })).toBe(
      "2015AAAA01",
    );
    expect(selectionPersonId({ wcaId: null, registrantId: 9 })).toBe("r-9");
    expect(selectionPersonId({ wcaId: null, registrantId: null })).toBe("");
  });
});
