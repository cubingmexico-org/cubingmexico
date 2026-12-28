import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const fetchLiveCompetitionMeta = vi.hoisted(() => vi.fn());
const getPublicWcif = vi.hoisted(() => vi.fn());
const getCheckInStatusMap = vi.hoisted(() => vi.fn());
const canManageCheckIn = vi.hoisted(() => vi.fn());

vi.mock("next/server", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/server")>()),
  connection: async () => {},
}));
vi.mock("@/lib/wca", () => ({ fetchLiveCompetitionMeta }));
vi.mock("@/lib/public-wcif", () => ({
  getPublicWcif,
}));
vi.mock("@/lib/check-in-store", () => ({ getCheckInStatusMap }));
vi.mock("@/lib/check-in-access", () => ({ canManageCheckIn }));
vi.mock("@/lib/state-edit-access", () => ({
  canEditCompetitorStates: async () => ({ allowed: false, userId: null }),
}));
vi.mock("@/lib/enrich", () => ({
  getPersonStateMap: async () => new Map(),
  getPersonStateOverrideMap: async () => new Map(),
}));

function emptyQuery() {
  const chain: Record<string, unknown> = {};
  for (const key of ["from", "where", "orderBy", "innerJoin", "leftJoin"]) {
    chain[key] = () => chain;
  }
  chain.catch = () => chain;
  chain.then = (resolve: (rows: unknown[]) => unknown) => resolve([]);
  return chain;
}

vi.mock("@workspace/db", () => ({
  db: { select: () => emptyQuery() },
}));

import { GET } from "./route";

const meta = {
  id: "Comp2026",
  name: "Comp 2026",
  scoretakingSoftware: "WCA Live",
};

function context(competitionId = "Comp2026") {
  return { params: Promise.resolve({ competitionId }) };
}

beforeEach(() => {
  vi.clearAllMocks();
  fetchLiveCompetitionMeta.mockResolvedValue(meta);
  getPublicWcif.mockResolvedValue({
    persons: [
      {
        name: "Ana",
        wcaUserId: 1,
        wcaId: null,
        registrantId: 1,
        countryIso2: "MX",
        registration: { isCompeting: true, eventIds: ["333"] },
        assignments: [],
      },
    ],
  });
  getCheckInStatusMap.mockResolvedValue(new Map([[1, "present"]]));
  canManageCheckIn.mockResolvedValue({ allowed: true, userId: "2015ORG01" });
});

describe("GET /api/live/[competitionId]/check-in", () => {
  it("returns the roster with statuses and is not publicly cached", async () => {
    const response = await GET(new Request("http://x") as never, context());
    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");

    const json = await response.json();
    expect(json.success).toBe(true);
    expect(json.data.canManage).toBe(true);
    expect(json.data.canEditStates).toBe(false);
    expect(json.data.allStates).toEqual([]);
    expect(json.data.counts).toEqual({
      total: 1,
      present: 1,
      absent: 0,
      pending: 0,
    });
    expect(json.data.persons[0]).toMatchObject({
      name: "Ana",
      registrantId: 1,
      status: "present",
      isOrganizerOrDelegate: false,
      hasExplicitStaffRole: false,
    });
    expect(json.data.giveawayPersons).toHaveLength(1);
  });

  it("omits the giveaway roster when the viewer cannot manage", async () => {
    canManageCheckIn.mockResolvedValue({ allowed: false, userId: null });
    const response = await GET(new Request("http://x") as never, context());
    const json = await response.json();
    expect(json.data.canManage).toBe(false);
    expect(json.data.giveawayPersons).toEqual([]);
    expect(json.data.persons).toHaveLength(1);
  });

  it("returns 404 when the competition is unknown", async () => {
    fetchLiveCompetitionMeta.mockResolvedValue(null);
    const response = await GET(new Request("http://x") as never, context());
    expect(response.status).toBe(404);
  });
});
