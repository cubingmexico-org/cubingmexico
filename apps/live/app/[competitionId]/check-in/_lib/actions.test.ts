import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const getPublicWcif = vi.hoisted(() => vi.fn());
const canManageCheckIn = vi.hoisted(() => vi.fn());
const requireWcaAccessToken = vi.hoisted(() => vi.fn());
const getAuthorizedWcif = vi.hoisted(() => vi.fn());
const checkWcif = vi.hoisted(() => vi.fn());
const patchWcif = vi.hoisted(() => vi.fn());
const updateTag = vi.hoisted(() => vi.fn());
const dbInsert = vi.hoisted(() => vi.fn());
const dbDelete = vi.hoisted(() => vi.fn());

vi.mock("next/cache", () => ({ updateTag }));
vi.mock("@/lib/public-wcif", () => ({
  getPublicWcif,
}));
vi.mock("@/lib/check-in-access", () => ({ canManageCheckIn }));
vi.mock("@workspace/shared/wca-wcif", () => ({
  requireWcaAccessToken,
  getAuthorizedWcif,
  checkWcif,
  patchWcif,
}));
vi.mock("@workspace/db", () => ({
  db: {
    insert: () => ({
      values: (values: unknown) => ({
        onConflictDoUpdate: async (conflict: unknown) => {
          dbInsert(values, conflict);
        },
      }),
    }),
    delete: () => ({
      where: async (where: unknown) => {
        dbDelete(where);
      },
    }),
  },
}));

import { reassignStaffAssignment, setCheckInStatus } from "./actions";

function person(
  id: number,
  assignments: { activityId: number; assignmentCode: string }[] = [],
) {
  return {
    name: `P${id}`,
    wcaUserId: id,
    wcaId: null,
    registrantId: id,
    countryIso2: "MX",
    registration: { isCompeting: true, eventIds: ["333"] },
    assignments,
  };
}

const schedule = {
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
          ],
        },
      ],
    },
  ],
};

const publicWcif = { persons: [person(1), person(2)], schedule };

function authorizedWcif() {
  return {
    formatVersion: "1.0",
    id: "Comp2026",
    persons: [
      person(1, [{ activityId: 10, assignmentCode: "staff-judge" }]),
      person(2),
    ],
    schedule,
  };
}

const reassignInput = {
  competitionId: "Comp2026",
  activityId: 10,
  assignmentCode: "staff-judge",
  fromWcaUserId: 1,
  toWcaUserId: 2,
};

beforeEach(() => {
  vi.clearAllMocks();
  getPublicWcif.mockResolvedValue(publicWcif);
  canManageCheckIn.mockResolvedValue({ allowed: true, userId: "2015ORG01" });
  requireWcaAccessToken.mockResolvedValue("token");
  getAuthorizedWcif.mockImplementation(async () => authorizedWcif());
  checkWcif.mockResolvedValue({ ok: true });
  patchWcif.mockResolvedValue({ ok: true });
});

describe("setCheckInStatus", () => {
  it("rejects users without permission", async () => {
    canManageCheckIn.mockResolvedValue({ allowed: false, userId: null });
    const result = await setCheckInStatus({
      competitionId: "Comp2026",
      wcaUserIds: [1],
      status: "present",
    });
    expect(result).toEqual({ ok: false, error: "No tienes permiso." });
    expect(dbInsert).not.toHaveBeenCalled();
  });

  it("rejects people outside the roster", async () => {
    const result = await setCheckInStatus({
      competitionId: "Comp2026",
      wcaUserIds: [1, 99],
      status: "absent",
    });
    expect(result.ok).toBe(false);
    expect(dbInsert).not.toHaveBeenCalled();
  });

  it("upserts statuses in bulk", async () => {
    const result = await setCheckInStatus({
      competitionId: "Comp2026",
      wcaUserIds: [1, 2, 2],
      status: "absent",
    });
    expect(result).toEqual({ ok: true });
    const [values] = dbInsert.mock.calls[0]!;
    expect(values).toEqual([
      {
        competitionId: "Comp2026",
        wcaUserId: 1,
        status: "absent",
        updatedBy: "2015ORG01",
      },
      {
        competitionId: "Comp2026",
        wcaUserId: 2,
        status: "absent",
        updatedBy: "2015ORG01",
      },
    ]);
  });

  it("resets to pending by deleting rows", async () => {
    const result = await setCheckInStatus({
      competitionId: "Comp2026",
      wcaUserIds: [1],
      status: null,
    });
    expect(result).toEqual({ ok: true });
    expect(dbDelete).toHaveBeenCalledTimes(1);
    expect(dbInsert).not.toHaveBeenCalled();
  });
});

describe("reassignStaffAssignment", () => {
  it("rejects users without permission", async () => {
    canManageCheckIn.mockResolvedValue({ allowed: false, userId: null });
    const result = await reassignStaffAssignment(reassignInput);
    expect(result).toEqual({ ok: false, error: "No tienes permiso." });
    expect(patchWcif).not.toHaveBeenCalled();
  });

  it("patches the WCIF with the assignment moved and busts the cache", async () => {
    const result = await reassignStaffAssignment(reassignInput);
    expect(result).toEqual({ ok: true });

    expect(checkWcif).toHaveBeenCalledTimes(1);
    const sent = patchWcif.mock.calls[0]![2] as {
      persons: { wcaUserId: number; assignments: unknown[] }[];
    };
    expect(sent.persons.find((p) => p.wcaUserId === 1)!.assignments).toEqual(
      [],
    );
    expect(sent.persons.find((p) => p.wcaUserId === 2)!.assignments).toEqual([
      { activityId: 10, assignmentCode: "staff-judge", stationNumber: null },
    ]);
    expect(updateTag).toHaveBeenCalledWith("wca-wcif-public-Comp2026");
  });

  it("reports a stale assignment without writing", async () => {
    getAuthorizedWcif.mockImplementation(async () => ({
      ...authorizedWcif(),
      persons: [person(1), person(2)],
    }));
    const result = await reassignStaffAssignment(reassignInput);
    expect(result.ok).toBe(false);
    expect(patchWcif).not.toHaveBeenCalled();
    expect(updateTag).not.toHaveBeenCalled();
  });

  it("surfaces WCA validation and save errors", async () => {
    checkWcif.mockResolvedValueOnce({ ok: false, error: "WCIF inválido" });
    expect(await reassignStaffAssignment(reassignInput)).toEqual({
      ok: false,
      error: "WCIF inválido",
    });
    expect(patchWcif).not.toHaveBeenCalled();

    patchWcif.mockResolvedValueOnce({
      ok: false,
      error: "Resultados publicados",
    });
    expect(await reassignStaffAssignment(reassignInput)).toEqual({
      ok: false,
      error: "Resultados publicados",
    });
    expect(updateTag).not.toHaveBeenCalled();
  });

  it("returns the token error when the user has no WCA token", async () => {
    requireWcaAccessToken.mockRejectedValue(new Error("sin token"));
    expect(await reassignStaffAssignment(reassignInput)).toEqual({
      ok: false,
      error: "sin token",
    });
  });
});
