import { describe, expect, it } from "vitest";
import {
  buildLiveAssignmentRows,
  buildLivePersonAssignmentTimeline,
  buildLivePersonAssignmentsForFilter,
  extractLiveAssignmentPersons,
  liveAssignmentCodeLabel,
  parseLiveGroupNumber,
} from "./assignments";

const sampleWcif = {
  persons: [
    {
      name: "Ana Ejemplo",
      wcaUserId: 10,
      wcaId: "2019EJEM01",
      registrantId: 1,
      countryIso2: "MX",
      registration: { isCompeting: true },
      assignments: [
        {
          activityId: 101,
          assignmentCode: "competitor",
          stationNumber: 3,
        },
        {
          activityId: 102,
          assignmentCode: "staff-judge",
          stationNumber: null,
        },
      ],
    },
    {
      name: "Sin Asignaciones",
      wcaUserId: 11,
      wcaId: null,
      registrantId: 2,
      countryIso2: "MX",
      registration: { isCompeting: true },
      assignments: [],
    },
    {
      name: "No Compite",
      wcaUserId: 12,
      wcaId: null,
      registrantId: 3,
      countryIso2: "MX",
      registration: { isCompeting: false },
      assignments: [
        { activityId: 101, assignmentCode: "competitor", stationNumber: 1 },
      ],
    },
  ],
  schedule: {
    venues: [
      {
        rooms: [
          {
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

describe("live assignments", () => {
  it("labels common assignment codes in Spanish", () => {
    expect(liveAssignmentCodeLabel("competitor")).toBe("Competidor");
    expect(liveAssignmentCodeLabel("staff-scrambler")).toBe("Mezclador");
  });

  it("parses group numbers from activity codes", () => {
    expect(parseLiveGroupNumber("333-r1-g2")).toBe(2);
    expect(parseLiveGroupNumber("333-r1")).toBeNull();
  });

  it("extracts only competing persons with assignments", () => {
    const persons = extractLiveAssignmentPersons(sampleWcif);
    expect(persons).toHaveLength(1);
    expect(persons[0]?.wcaUserId).toBe(10);
    expect(persons[0]?.name).toBe("Ana Ejemplo");
  });

  it("builds a chronological timeline with room and group", () => {
    const rows = buildLivePersonAssignmentTimeline(sampleWcif, 10);
    expect(rows).toHaveLength(2);
    expect(rows[0]?.activityId).toBe(101);
    expect(rows[0]?.groupNumber).toBe(1);
    expect(rows[0]?.roomName).toBe("Sala A");
    expect(rows[0]?.assignmentCode).toBe("competitor");
    expect(rows[0]?.stationNumber).toBe(3);
    expect(rows[1]?.assignmentCode).toBe("staff-judge");
    expect(rows[1]?.orphan).toBe(false);
  });

  it("marks unknown activities as orphan", () => {
    const rows = buildLivePersonAssignmentTimeline(
      {
        persons: [
          {
            name: "Huérfano",
            wcaUserId: 99,
            assignments: [
              {
                activityId: 999,
                assignmentCode: "competitor",
                stationNumber: null,
              },
            ],
          },
        ],
        schedule: { venues: [] },
      },
      99,
    );
    expect(rows).toHaveLength(1);
    expect(rows[0]?.orphan).toBe(true);
    expect(rows[0]?.roomName).toBe("—");
  });

  it("builds flat rows for all competitors", () => {
    const rows = buildLiveAssignmentRows(sampleWcif);
    expect(rows).toHaveLength(2);
    expect(rows[0]?.personName).toBe("Ana Ejemplo");
    expect(rows[0]?.registrantId).toBe(1);
  });

  it("resolves a person timeline by wcaId or registrantId", () => {
    expect(
      buildLivePersonAssignmentsForFilter(sampleWcif, {
        wcaId: "2019EJEM01",
        registrantId: null,
      }),
    ).toHaveLength(2);
    expect(
      buildLivePersonAssignmentsForFilter(sampleWcif, {
        wcaId: null,
        registrantId: 1,
      }),
    ).toHaveLength(2);
    expect(
      buildLivePersonAssignmentsForFilter(sampleWcif, {
        wcaId: null,
        registrantId: 999,
      }),
    ).toHaveLength(0);
  });
});
