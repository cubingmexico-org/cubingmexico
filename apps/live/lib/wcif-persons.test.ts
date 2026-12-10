import { describe, expect, it } from "vitest";
import { extractLiveWcifPersons } from "./wcif-persons";

describe("extractLiveWcifPersons", () => {
  it("returns registered competing persons sorted by name", () => {
    const persons = extractLiveWcifPersons({
      persons: [
        {
          name: "Zoe",
          wcaId: "2010ZOE01",
          registrantId: 2,
          countryIso2: "MX",
          registration: { isCompeting: true },
        },
        {
          name: "Ada",
          wcaId: "2015ADAM01",
          wcaUserId: 42,
          registrantId: 1,
          countryIso2: "MX",
          registration: { isCompeting: true },
        },
        {
          name: "Staff Only",
          wcaId: null,
          registrantId: null,
          countryIso2: "MX",
        },
        {
          name: "Withdrawn",
          wcaId: "2011WITH01",
          registrantId: 3,
          countryIso2: "MX",
          registration: { isCompeting: false },
        },
      ],
    });

    expect(persons.map((p) => p.name)).toEqual(["Ada", "Zoe"]);
    expect(persons[0]?.registrantId).toBe(1);
    expect(persons[0]?.wcaUserId).toBe(42);
    expect(persons[1]?.wcaUserId).toBeNull();
  });
});
