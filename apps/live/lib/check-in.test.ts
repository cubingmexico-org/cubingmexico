import { describe, expect, it } from "vitest";
import {
  buildCheckInSummary,
  countCheckIns,
  type StoredCheckInStatus,
} from "./check-in";

function person(
  id: number,
  name: string,
  assignments: {
    activityId: number;
    assignmentCode: string;
    stationNumber?: number | null;
  }[] = [],
  extra: Record<string, unknown> = {},
) {
  return {
    name,
    wcaUserId: id,
    wcaId: `2020TEST${String(id).padStart(2, "0")}`,
    registrantId: id,
    countryIso2: "MX",
    registration: { isCompeting: true, eventIds: ["333"] },
    assignments,
    ...extra,
  };
}

const wcif = {
  persons: [
    person(1, "Ana", [
      { activityId: 10, assignmentCode: "staff-judge", stationNumber: 2 },
      { activityId: 11, assignmentCode: "competitor" },
    ]),
    person(2, "Beto", [
      { activityId: 11, assignmentCode: "staff-judge" },
      // R1 competitor group → not OTS; still free during Ana's G1 staff slot.
      { activityId: 11, assignmentCode: "competitor" },
    ]),
    person(3, "Carla", [{ activityId: 10, assignmentCode: "competitor" }]),
    person(4, "Diego", [{ activityId: 12, assignmentCode: "staff-judge" }]),
    person(5, "Eva", []),
    person(6, "Fer", [], { registration: { isCompeting: false } }),
  ],
  schedule: {
    venues: [
      {
        rooms: [
          {
            name: "Salón",
            activities: [
              {
                id: 1,
                name: "3x3 Ronda 1",
                activityCode: "333-r1",
                startTime: "2026-12-12T10:00:00Z",
                endTime: "2026-12-12T12:00:00Z",
                childActivities: [
                  {
                    id: 10,
                    name: "3x3 Ronda 1 Grupo 1",
                    activityCode: "333-r1-g1",
                    startTime: "2026-12-12T10:00:00Z",
                    endTime: "2026-12-12T11:00:00Z",
                  },
                  {
                    id: 11,
                    name: "3x3 Ronda 1 Grupo 2",
                    activityCode: "333-r1-g2",
                    startTime: "2026-12-12T11:00:00Z",
                    endTime: "2026-12-12T12:00:00Z",
                  },
                  {
                    id: 12,
                    name: "3x3 Ronda 1 Grupo 3",
                    activityCode: "333-r1-g3",
                    startTime: "2026-12-12T10:30:00Z",
                    endTime: "2026-12-12T11:30:00Z",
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

describe("buildCheckInSummary", () => {
  it("lists roster with pending default and skips non-competing persons", () => {
    const summary = buildCheckInSummary(wcif, new Map());
    expect(summary.persons.map((p) => p.name)).toEqual([
      "Ana",
      "Beto",
      "Carla",
      "Diego",
      "Eva",
    ]);
    expect(summary.counts).toEqual({
      total: 5,
      present: 0,
      absent: 0,
      pending: 5,
    });
    expect(summary.uncovered).toEqual([]);
    expect(summary.persons.every((p) => !p.isOrganizerOrDelegate)).toBe(true);
    expect(summary.persons.every((p) => !p.hasExplicitStaffRole)).toBe(true);
  });

  it("flags organizer/delegate and explicit staff roles from the WCIF", () => {
    const withRoles = {
      ...wcif,
      persons: [
        person(1, "Ana", [], { roles: ["staff-judge"] }),
        person(2, "Beto", [], { roles: ["organizer"] }),
        person(3, "Carla", [], { roles: ["delegate", "staff-scrambler"] }),
        person(4, "Diego", [{ activityId: 12, assignmentCode: "staff-judge" }]),
      ],
    };
    const summary = buildCheckInSummary(withRoles, new Map());
    expect(summary.persons.find((p) => p.name === "Ana")).toMatchObject({
      hasExplicitStaffRole: true,
      isOrganizerOrDelegate: false,
    });
    expect(summary.persons.find((p) => p.name === "Beto")).toMatchObject({
      hasExplicitStaffRole: false,
      isOrganizerOrDelegate: true,
    });
    expect(summary.persons.find((p) => p.name === "Carla")).toMatchObject({
      hasExplicitStaffRole: true,
      isOrganizerOrDelegate: true,
    });
    // Staff assignments alone do not count as an explicit staff role.
    expect(summary.persons.find((p) => p.name === "Diego")).toMatchObject({
      hasExplicitStaffRole: false,
      isOrganizerOrDelegate: false,
      staffAssignmentCount: 1,
    });
  });

  it("flags staff assignments of absent people and ranks free candidates", () => {
    const statuses = new Map<number, StoredCheckInStatus>([
      [1, "absent"],
      [2, "present"],
      [3, "present"],
      [5, "present"],
    ]);
    const summary = buildCheckInSummary(wcif, statuses);

    expect(summary.counts).toMatchObject({ present: 3, absent: 1, pending: 1 });
    // Only the staff assignment (not the competitor one) is flagged.
    expect(summary.uncovered).toHaveLength(1);
    const item = summary.uncovered[0]!;
    expect(item.activityId).toBe(10);
    expect(item.assignmentCode).toBe("staff-judge");
    expect(item.stationNumber).toBe(2);
    expect(item.absentPerson.name).toBe("Ana");

    // Eva is OTS (no R1 competitor group); Beto is free with same role but not OTS.
    // OTS ranks first even when Beto has hasSameRole.
    expect(item.candidates.map((c) => c.name)).toEqual(["Eva", "Beto"]);
    expect(item.candidates[0]).toMatchObject({
      status: "present",
      isOts: true,
    });
    expect(item.candidates[1]).toMatchObject({
      status: "present",
      hasSameRole: true,
      isOts: false,
    });
  });

  it("never suggests absent people and puts pending last within OTS/non-OTS", () => {
    const statuses = new Map<number, StoredCheckInStatus>([
      [1, "absent"],
      [2, "absent"],
      [5, "present"],
    ]);
    const summary = buildCheckInSummary(wcif, statuses);
    const first = summary.uncovered.find(
      (u) => u.activityId === 10 && u.absentPerson.wcaUserId === 1,
    )!;
    expect(first.candidates.map((c) => c.name)).toEqual(["Eva"]);
    const second = summary.uncovered.find(
      (u) => u.absentPerson.wcaUserId === 2,
    )!;
    // Eva (OTS present) before Carla (pending, not OTS).
    expect(second.candidates.map((c) => [c.name, c.status, c.isOts])).toEqual([
      ["Eva", "present", true],
      ["Carla", "pending", false],
    ]);
  });
});

describe("countCheckIns", () => {
  it("counts by status", () => {
    expect(
      countCheckIns([
        { status: "present" },
        { status: "absent" },
        { status: "pending" },
        { status: "pending" },
      ]),
    ).toEqual({ total: 4, present: 1, absent: 1, pending: 2 });
  });
});
