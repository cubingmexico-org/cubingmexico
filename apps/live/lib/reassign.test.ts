import { describe, expect, it } from "vitest";
import { applyStaffReassignment } from "./reassign";

function makeWcif() {
  return {
    persons: [
      {
        wcaUserId: 1,
        name: "Ana",
        registrantId: 1,
        registration: { isCompeting: true },
        assignments: [
          { activityId: 10, assignmentCode: "staff-judge", stationNumber: 3 },
        ],
      },
      {
        wcaUserId: 2,
        name: "Beto",
        registrantId: 2,
        registration: { isCompeting: true },
        assignments: [],
      },
      {
        wcaUserId: 3,
        name: "Carla",
        registrantId: 3,
        registration: { isCompeting: true },
        assignments: [{ activityId: 11, assignmentCode: "competitor" }],
      },
      {
        wcaUserId: 4,
        name: "Diego",
        registrantId: 4,
        registration: { isCompeting: false },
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
