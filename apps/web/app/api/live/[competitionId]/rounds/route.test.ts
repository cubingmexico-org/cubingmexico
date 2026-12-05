import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const fetchLiveCompetitionMeta = vi.hoisted(() => vi.fn());
const fetchLiveRounds = vi.hoisted(() => vi.fn());
const getPublicWcif = vi.hoisted(() => vi.fn());

vi.mock("next/server", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/server")>()),
  connection: async () => {},
}));

vi.mock("@/lib/live/wca", () => ({
  fetchLiveCompetitionMeta,
  fetchLiveRounds,
}));

vi.mock("@/app/(root)/competitions/[id]/_lib/queries", () => ({
  getPublicWcif,
}));

import { GET } from "./route";

function request(competitionId: string) {
  return GET(new NextRequest("http://localhost/api/live/x/rounds"), {
    params: Promise.resolve({ competitionId }),
  });
}

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  getPublicWcif.mockResolvedValue(null);
});

afterEach(() => {
  fetchLiveCompetitionMeta.mockReset();
  fetchLiveRounds.mockReset();
  getPublicWcif.mockReset();
  vi.restoreAllMocks();
});

describe("GET /api/live/[competitionId]/rounds", () => {
  it("rejects empty competition ids", async () => {
    const response = await request("");
    expect(response.status).toBe(400);
    expect(fetchLiveRounds).not.toHaveBeenCalled();
  });

  it("returns 404 when the competition is missing", async () => {
    fetchLiveCompetitionMeta.mockResolvedValue(null);
    fetchLiveRounds.mockResolvedValue({ rounds: [] });

    const response = await request("Missing2026");

    expect(response.status).toBe(404);
  });

  it("returns rounds with a short shared cache", async () => {
    fetchLiveCompetitionMeta.mockResolvedValue({
      id: "Foo2026",
      name: "Foo 2026",
      scoretakingSoftware: "internal",
      startDate: "2026-01-01",
      endDate: "2026-01-02",
      city: "CDMX",
      venue: "Venue",
    });
    fetchLiveRounds.mockResolvedValue({
      rounds: [{ id: "333-r1", format: "a", state: "open" }],
    });

    const response = await request("Foo2026");
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe(
      "public, s-maxage=10, stale-while-revalidate=20",
    );
    expect(body.success).toBe(true);
    expect(body.data.rounds).toHaveLength(1);
    expect(body.data.rounds[0]).toMatchObject({
      id: "333-r1",
      schedule: null,
    });
    expect(body.data.officialLiveUrl).toContain("/competitions/Foo2026/live");
    expect(getPublicWcif).toHaveBeenCalledWith("Foo2026");
  });

  it("attaches WCIF schedule windows when available", async () => {
    fetchLiveCompetitionMeta.mockResolvedValue({
      id: "Foo2026",
      name: "Foo 2026",
      scoretakingSoftware: "internal",
      startDate: "2026-01-01",
      endDate: "2026-01-02",
      city: "CDMX",
      venue: "Venue",
    });
    fetchLiveRounds.mockResolvedValue({
      rounds: [{ id: "333-r1", format: "a", state: "open" }],
    });
    getPublicWcif.mockResolvedValue({
      schedule: {
        venues: [
          {
            timezone: "America/Mexico_City",
            rooms: [
              {
                activities: [
                  {
                    activityCode: "333-r1",
                    startTime: "2026-01-01T20:00:00Z",
                    endTime: "2026-01-01T21:00:00Z",
                  },
                ],
              },
            ],
          },
        ],
      },
    });

    const response = await request("Foo2026");
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.data.rounds[0].schedule).toMatchObject({
      startTime: "2026-01-01T20:00:00Z",
      endTime: "2026-01-01T21:00:00Z",
      timeZone: "America/Mexico_City",
    });
  });

  it("returns 502 when upstream fails", async () => {
    fetchLiveCompetitionMeta.mockRejectedValue(new Error("upstream"));
    fetchLiveRounds.mockResolvedValue({ rounds: [] });

    const response = await request("Foo2026");

    expect(response.status).toBe(502);
  });

  it("returns 422 for classic WCA Live without calling ILR rounds", async () => {
    fetchLiveCompetitionMeta.mockResolvedValue({
      id: "Foo2026",
      name: "Foo 2026",
      scoretakingSoftware: "wca_live",
      startDate: "2026-01-01",
      endDate: "2026-01-02",
      city: "CDMX",
      venue: "Venue",
    });

    const response = await request("Foo2026");
    const body = await response.json();

    expect(response.status).toBe(422);
    expect(body.success).toBe(false);
    expect(body.code).toBe("wca_live");
    expect(body.data.officialLiveUrl).toContain(
      "live.worldcubeassociation.org",
    );
    expect(fetchLiveRounds).not.toHaveBeenCalled();
  });
});
