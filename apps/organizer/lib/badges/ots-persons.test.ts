import { describe, expect, it } from "vitest";
import type { ExtendedPerson, WCIF } from "@/types/wcif";
import { isOtsPerson } from "./ots-persons";

function person(
  name: string,
  values: Partial<ExtendedPerson> = {},
): ExtendedPerson {
  return {
    name,
    wcaUserId: 1,
    wcaId: "2015TEST01",
    registrantId: 1,
    countryIso2: "MX",
    gender: "m",
    registration: {
      wcaRegistrationId: 1,
      eventIds: ["333"],
      status: "accepted",
      isCompeting: true,
    },
    avatar: null,
    roles: [],
    assignments: [],
    personalBests: [],
    extensions: [],
    stateId: null,
    ...values,
  };
}

function wcifWithGroup(): WCIF {
  return {
    formatVersion: "1.0",
    id: "Test2025",
    name: "Test 2025",
    shortName: "Test 2025",
    persons: [],
    events: [],
    schedule: {
      numberOfDays: 1,
      startDate: "2025-01-01",
      venues: [
        {
          id: 1,
          name: "Venue",
          latitudeMicrodegrees: 0,
          longitudeMicrodegrees: 0,
          countryIso2: "MX",
          timezone: "America/Mexico_City",
          rooms: [
            {
              id: 1,
              name: "Main",
              color: "#000",
              activities: [
                {
                  id: 10,
                  name: "3x3",
                  activityCode: "333-r1",
                  startTime: "2025-01-01T10:00:00Z",
                  endTime: "2025-01-01T11:00:00Z",
                  childActivities: [
                    {
                      id: 11,
                      name: "G1",
                      activityCode: "333-r1-g1",
                      startTime: "2025-01-01T10:00:00Z",
                      endTime: "2025-01-01T10:30:00Z",
                      childActivities: [],
                      extensions: [],
                    },
                  ],
                  extensions: [],
                },
              ],
            },
          ],
        },
      ],
    },
    competitorLimit: null,
    extensions: [],
  } as unknown as WCIF;
}

describe("isOtsPerson", () => {
  it("detects accepted competitors missing R1 group assignment", () => {
    expect(isOtsPerson(person("Ana"), wcifWithGroup())).toBe(true);
  });

  it("excludes people who already have a competitor assignment", () => {
    expect(
      isOtsPerson(
        person("Ana", {
          assignments: [
            {
              activityId: 11,
              stationNumber: 1,
              assignmentCode: "competitor",
            },
          ],
        }),
        wcifWithGroup(),
      ),
    ).toBe(false);
  });
});
