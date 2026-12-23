import { describe, expect, it } from "vitest";
import {
  assignmentCodeLabel,
  buildPersonAssignmentTimeline,
  findActivityById,
  isOtsPerson,
  parseGroupNumber,
  timesOverlap,
} from "./wcif-schedule";

const sampleWcif = {
  persons: [
    {
      name: "Ana Ejemplo",
      wcaUserId: 10,
      assignments: [
        { activityId: 102, assignmentCode: "staff-judge", stationNumber: null },
        { activityId: 101, assignmentCode: "competitor", stationNumber: 3 },
        { activityId: 999, assignmentCode: "competitor" },
      ],
    },
  ],
  schedule: {
    venues: [
      {
        id: 1,
        rooms: [
          {
            id: 7,
            name: "Sala A",
            activities: [
              {
                id: 100,
                name: "3x3 Round 1",
                activityCode: "333-r1",
                startTime: "2026-01-01T15:00:00Z",
                endTime: "2026-01-01T16:00:00Z",
                childActivities: [
                  {
                    id: 101,
                    name: "Grupo 1",
                    activityCode: "333-r1-g1",
                    startTime: "2026-01-01T15:00:00Z",
                    endTime: "2026-01-01T15:30:00Z",
                  },
                  {
                    id: 102,
                    name: "Grupo 2",
                    activityCode: "333-r1-g2",
                    startTime: "2026-01-01T15:30:00Z",
                    endTime: "2026-01-01T16:00:00Z",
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

describe("findActivityById", () => {
  it("finds parent and child activities with their room", () => {
    expect(findActivityById(sampleWcif, 102)).toMatchObject({
      roomId: 7,
      roomName: "Sala A",
      venueId: 1,
      activity: { activityCode: "333-r1-g2" },
    });
    expect(findActivityById(sampleWcif, 100)?.activity.activityCode).toBe(
      "333-r1",
    );
    expect(findActivityById(sampleWcif, 999)).toBeNull();
    expect(findActivityById(null, 1)).toBeNull();
  });
});

describe("activity helpers", () => {
  it("parses group numbers", () => {
    expect(parseGroupNumber("333-r1-g12")).toBe(12);
    expect(parseGroupNumber("333-r1")).toBeNull();
  });

  it("labels assignment codes in Spanish", () => {
    expect(assignmentCodeLabel("competitor")).toBe("Competidor");
    expect(assignmentCodeLabel("staff-scrambler")).toBe("Mezclador");
    expect(assignmentCodeLabel("staff-delegate")).toBe("delegate");
    expect(assignmentCodeLabel("custom")).toBe("custom");
  });

  it("detects overlapping windows and ignores unknown times", () => {
    const a = {
      startTime: "2025-03-15T16:00:00Z",
      endTime: "2025-03-15T16:30:00Z",
    };
    expect(
      timesOverlap(a, {
        startTime: "2025-03-15T16:29:00Z",
        endTime: "2025-03-15T17:00:00Z",
      }),
    ).toBe(true);
    expect(
      timesOverlap(a, {
        startTime: "2025-03-15T16:30:00Z",
        endTime: "2025-03-15T17:00:00Z",
      }),
    ).toBe(false);
    expect(timesOverlap(a, { startTime: "", endTime: "" })).toBe(false);
  });
});

describe("buildPersonAssignmentTimeline", () => {
  it("sorts by start time and marks unknown activities as orphan", () => {
    const rows = buildPersonAssignmentTimeline(sampleWcif, 10);
    expect(
      rows.map((r) => [r.activityId, r.groupNumber, r.roomName, r.orphan]),
    ).toEqual([
      [101, 1, "Sala A", false],
      [102, 2, "Sala A", false],
      [999, null, "—", true],
    ]);
    expect(rows[0]?.stationNumber).toBe(3);
    expect(rows[2]?.activityName).toBe("Actividad #999");
    expect(buildPersonAssignmentTimeline(sampleWcif, 1)).toEqual([]);
  });
});

describe("isOtsPerson", () => {
  const person = (
    overrides: {
      status?: string;
      isCompeting?: boolean;
      assignments?: { activityId: number; assignmentCode: string }[];
    } = {},
  ) => ({
    registration: {
      status: overrides.status ?? "accepted",
      isCompeting: overrides.isCompeting ?? true,
      eventIds: ["333"],
    },
    assignments: overrides.assignments ?? [],
  });

  it("detects accepted competitors missing an R1 group assignment", () => {
    expect(isOtsPerson(person(), sampleWcif)).toBe(true);
    expect(
      isOtsPerson(
        person({
          assignments: [{ activityId: 101, assignmentCode: "competitor" }],
        }),
        sampleWcif,
      ),
    ).toBe(false);
  });

  it("excludes non-competing and pending registrations", () => {
    expect(isOtsPerson(person({ isCompeting: false }), sampleWcif)).toBe(false);
    expect(isOtsPerson(person({ status: "pending" }), sampleWcif)).toBe(false);
  });

  it("recognises group codes placed directly on schedule activities", () => {
    const leafGroups = {
      schedule: {
        venues: [
          {
            rooms: [
              {
                activities: [
                  { id: 1, activityCode: "333-r1-g1" },
                  { id: 2, activityCode: "333-r1-g2" },
                ],
              },
            ],
          },
        ],
      },
    };
    expect(isOtsPerson(person(), leafGroups)).toBe(true);
    expect(
      isOtsPerson(
        person({
          assignments: [{ activityId: 2, assignmentCode: "competitor" }],
        }),
        leafGroups,
      ),
    ).toBe(false);
  });
});
