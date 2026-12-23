import { describe, expect, it } from "vitest";
import {
  birthdatesByRegistrantId,
  emailsByRegistrantId,
  genderByRegistrantId,
} from "./wcif-persons";

describe("WCIF person lookups", () => {
  it("maps registrant ids to gender", () => {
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

  it("keeps only well-formed birthdates", () => {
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

  it("maps non-empty trimmed emails", () => {
    const wcif = {
      persons: [
        { registrantId: 1, name: "Ana", email: " ana@example.com " },
        { registrantId: 2, name: "Beto", email: "" },
        { registrantId: null, name: "Carla", email: "carla@example.com" },
      ],
    };
    expect(emailsByRegistrantId(wcif)).toEqual(
      new Map([
        [1, { registrantId: 1, name: "Ana", email: "ana@example.com" }],
      ]),
    );
  });

  it("returns empty maps for a missing WCIF", () => {
    expect(genderByRegistrantId(null)).toEqual(new Map());
    expect(birthdatesByRegistrantId(undefined)).toEqual(new Map());
    expect(emailsByRegistrantId({})).toEqual(new Map());
  });
});
