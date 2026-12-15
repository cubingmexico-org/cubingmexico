import { describe, expect, it } from "vitest";
import { isOtsPerson } from "./ots-persons";

function person(
  name: string,
  values: {
    registration?: {
      status?: string;
      isCompeting?: boolean;
      eventIds?: string[];
    } | null;
    assignments?: {
      activityId: number;
      assignmentCode: string;
      stationNumber?: number | null;
    }[];
  } = {},
) {
  return {
    name,
    wcaUserId: 1,
    wcaId: "2015TEST01",
    registrantId: 1,
    countryIso2: "MX",
    registration: {
      status: "accepted",
      isCompeting: true,
      eventIds: ["333"],
      ...values.registration,
    },
    assignments: values.assignments ?? [],
  };
}

function wcifWithGroup() {
  return {
    schedule: {
      venues: [
        {
          rooms: [
            {
              name: "Main",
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
                    },
                  ],
                },
              ],
            },
          ],
        },
      ],
    },
  };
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

  it("excludes non-competing and pending registrations", () => {
    expect(
      isOtsPerson(
        person("Ana", { registration: { isCompeting: false } }),
        wcifWithGroup(),
      ),
    ).toBe(false);
    expect(
      isOtsPerson(
        person("Ana", { registration: { status: "pending" } }),
        wcifWithGroup(),
      ),
    ).toBe(false);
  });
});
