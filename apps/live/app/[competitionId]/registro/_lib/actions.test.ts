import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const getPublicWcif = vi.hoisted(() => vi.fn());
const canManageCheckIn = vi.hoisted(() => vi.fn());
const getCheckInStatusMap = vi.hoisted(() => vi.fn());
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
vi.mock("@/lib/check-in-store", () => ({ getCheckInStatusMap }));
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

import {
  reassignStaffAssignment,
  refreshLiveCheckInRoster,
  setCheckInStatus,
} from "./actions";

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
    registration: {
      isCompeting: true,
      status: "accepted",
      eventIds: ["333"],
    },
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

function wcifWithStaff() {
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

const publicWcif = wcifWithStaff();

function authorizedWcif() {
  return wcifWithStaff();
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
  getCheckInStatusMap.mockResolvedValue(new Map());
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

  it("upserts statuses in bulk and auto-reassigns staff of absentees", async () => {
    const result = await setCheckInStatus({
      competitionId: "Comp2026",
      wcaUserIds: [1, 2, 2],
      status: "absent",
    });
    expect(result).toEqual({
      ok: true,
      autoAssigned: 0,
      uncoveredLeft: 1,
    });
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
    // Both marked absent → P2 is not a valid replacement; no WCIF patch.
    expect(patchWcif).not.toHaveBeenCalled();
  });

  it("auto-reassigns staff when marking one absent with a free replacement", async () => {
    const result = await setCheckInStatus({
      competitionId: "Comp2026",
      wcaUserIds: [1],
      status: "absent",
    });
    expect(result).toEqual({
      ok: true,
      autoAssigned: 1,
      uncoveredLeft: 0,
    });
    expect(patchWcif).toHaveBeenCalledTimes(1);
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

  it("does not patch WCIF when marking present", async () => {
    const result = await setCheckInStatus({
      competitionId: "Comp2026",
      wcaUserIds: [1],
      status: "present",
    });
    expect(result).toEqual({ ok: true });
    expect(patchWcif).not.toHaveBeenCalled();
    expect(requireWcaAccessToken).not.toHaveBeenCalled();
  });

  it("keeps check-in saved and warns when WCIF patch fails", async () => {
    patchWcif.mockResolvedValueOnce({
      ok: false,
      error: "Resultados publicados",
    });
    const result = await setCheckInStatus({
      competitionId: "Comp2026",
      wcaUserIds: [1],
      status: "absent",
    });
    expect(result).toEqual({
      ok: true,
      autoAssigned: 0,
      uncoveredLeft: 1,
      warning: "Resultados publicados",
    });
    expect(dbInsert).toHaveBeenCalled();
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
    expect(patchWcif).not.toHaveBeenCalled();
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

describe("refreshLiveCheckInRoster", () => {
  it("rejects users without permission", async () => {
    canManageCheckIn.mockResolvedValue({ allowed: false, userId: null });
    const result = await refreshLiveCheckInRoster({
      competitionId: "Comp2026",
    });
    expect(result).toEqual({ ok: false, error: "No tienes permiso." });
    expect(updateTag).not.toHaveBeenCalled();
  });

  it("invalidates the public WCIF cache for managers", async () => {
    const result = await refreshLiveCheckInRoster({
      competitionId: "Comp2026",
    });
    expect(result).toEqual({ ok: true });
    expect(updateTag).toHaveBeenCalledWith("wca-wcif-public-Comp2026");
  });
});
