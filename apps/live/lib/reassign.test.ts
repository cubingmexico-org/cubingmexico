import { describe, expect, it } from "vitest";
import { applyStaffReassignment, autoReassignAbsentStaff } from "./reassign";
import type { StoredCheckInStatus } from "./check-in";

function reg(extra: Record<string, unknown> = {}) {
  return {
    isCompeting: true,
    status: "accepted",
    eventIds: ["333"],
    ...extra,
  };
}

function makeWcif() {
  return {
    persons: [
      {
        wcaUserId: 1,
        name: "Ana",
        registrantId: 1,
        registration: reg(),
        assignments: [
          { activityId: 10, assignmentCode: "staff-judge", stationNumber: 3 },
        ],
      },
      {
        wcaUserId: 2,
        name: "Beto",
        registrantId: 2,
        registration: reg(),
        assignments: [],
      },
      {
        wcaUserId: 3,
        name: "Carla",
        registrantId: 3,
        registration: reg(),
        assignments: [{ activityId: 11, assignmentCode: "competitor" }],
      },
      {
        wcaUserId: 4,
        name: "Diego",
        registrantId: 4,
        registration: reg({ isCompeting: false }),
        assignments: [],
      },
    ],
    schedule: {
      venues: [
        {
          rooms: [
            {
              name: "Salón",
              activities: [
                {
                  id: 10,
                  name: "G1",
                  activityCode: "333-r1-g1",
                  startTime: "2026-12-12T10:00:00Z",
                  endTime: "2026-12-12T11:00:00Z",
                },
                {
                  id: 11,
                  name: "G2",
                  activityCode: "333-r1-g2",
                  startTime: "2026-12-12T10:30:00Z",
                  endTime: "2026-12-12T11:30:00Z",
                },
              ],
            },
          ],
        },
      ],
    },
  };
}

const base = {
  activityId: 10,
  assignmentCode: "staff-judge",
  fromWcaUserId: 1,
  toWcaUserId: 2,
};

describe("applyStaffReassignment", () => {
  it("moves the assignment, keeping the station, without mutating input", () => {
    const wcif = makeWcif();
    const result = applyStaffReassignment(wcif, base);
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    const [ana, beto] = result.wcif.persons;
    expect(ana!.assignments).toEqual([]);
    expect(beto!.assignments).toEqual([
      { activityId: 10, assignmentCode: "staff-judge", stationNumber: 3 },
    ]);
    expect(wcif.persons[0]!.assignments).toHaveLength(1);
  });

  it("rejects non-staff codes and same person", () => {
    expect(
      applyStaffReassignment(makeWcif(), {
        ...base,
        assignmentCode: "competitor",
      }),
    ).toEqual({ ok: false, error: "not-staff" });
    expect(
      applyStaffReassignment(makeWcif(), { ...base, toWcaUserId: 1 }),
    ).toEqual({ ok: false, error: "same-person" });
  });

  it("detects a stale source assignment", () => {
    expect(
      applyStaffReassignment(makeWcif(), { ...base, activityId: 99 }),
    ).toEqual({ ok: false, error: "source-missing" });
  });

  it("rejects targets that are missing, not competing or busy", () => {
    expect(
      applyStaffReassignment(makeWcif(), { ...base, toWcaUserId: 99 }),
    ).toEqual({ ok: false, error: "target-missing" });
    expect(
      applyStaffReassignment(makeWcif(), { ...base, toWcaUserId: 4 }),
    ).toEqual({ ok: false, error: "target-not-competing" });
    // Carla competes in a group overlapping 10:30-11:00.
    expect(
      applyStaffReassignment(makeWcif(), { ...base, toWcaUserId: 3 }),
    ).toEqual({ ok: false, error: "target-busy" });
  });
});

describe("autoReassignAbsentStaff", () => {
  it("moves staff roles to the best free OTS candidate", () => {
    const wcif = makeWcif();
    const statuses = new Map<number, StoredCheckInStatus>([[1, "absent"]]);
    const result = autoReassignAbsentStaff(wcif, statuses, [1]);

    expect(result.assigned).toHaveLength(1);
    expect(result.assigned[0]).toMatchObject({
      fromWcaUserId: 1,
      toWcaUserId: 2,
      toName: "Beto",
      assignmentCode: "staff-judge",
    });
    expect(result.skipped).toEqual([]);
    expect(
      result.wcif.persons.find((p) => p.wcaUserId === 1)!.assignments,
    ).toEqual([]);
    expect(
      result.wcif.persons.find((p) => p.wcaUserId === 2)!.assignments,
    ).toEqual([
      { activityId: 10, assignmentCode: "staff-judge", stationNumber: 3 },
    ]);
    expect(wcif.persons[0]!.assignments).toHaveLength(1);
  });

  it("skips roles with no free candidate and leaves competitor assignments", () => {
    const wcif = makeWcif();
    // Only Carla is free-ish but she overlaps activity 10; mark Beto absent too.
    wcif.persons[1]!.assignments = [
      { activityId: 10, assignmentCode: "competitor" },
    ];
    const statuses = new Map<number, StoredCheckInStatus>([[1, "absent"]]);
    const result = autoReassignAbsentStaff(wcif, statuses, [1]);

    expect(result.assigned).toEqual([]);
    expect(result.skipped).toHaveLength(1);
    expect(result.skipped[0]).toMatchObject({
      fromWcaUserId: 1,
      assignmentCode: "staff-judge",
    });
    expect(
      result.wcif.persons.find((p) => p.wcaUserId === 1)!.assignments,
    ).toEqual([
      { activityId: 10, assignmentCode: "staff-judge", stationNumber: 3 },
    ]);
  });

  it("chains multiple roles without double-booking one replacement", () => {
    const wcif = makeWcif();
    wcif.persons[0]!.assignments = [
      { activityId: 10, assignmentCode: "staff-judge", stationNumber: 1 },
      { activityId: 11, assignmentCode: "staff-scrambler", stationNumber: 2 },
    ];
    // Eva: free OTS for both non-overlapping? 10 and 11 overlap — so one person
    // can only take one. Add Eva free for both slots sequentially via two people.
    wcif.persons.push({
      wcaUserId: 5,
      name: "Eva",
      registrantId: 5,
      registration: reg(),
      assignments: [],
    });
    const statuses = new Map<number, StoredCheckInStatus>([[1, "absent"]]);
    const result = autoReassignAbsentStaff(wcif, statuses, [1]);

    expect(result.assigned).toHaveLength(2);
    const targets = result.assigned.map((a) => a.toWcaUserId).sort();
    expect(targets).toEqual([2, 5]);
    expect(result.skipped).toEqual([]);
  });
});
