import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const fetchLiveCompetitionMeta = vi.hoisted(() => vi.fn());
const fetchLiveRounds = vi.hoisted(() => vi.fn());
const fetchLiveRoundDetails = vi.hoisted(() => vi.fn());
const enrichLiveRoundDetails = vi.hoisted(() => vi.fn());
const getPublicWcif = vi.hoisted(() => vi.fn());

vi.mock("next/server", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/server")>()),
  connection: async () => {},
}));

vi.mock("@/lib/wca", () => ({
  fetchLiveCompetitionMeta,
  fetchLiveRounds,
  fetchLiveRoundDetails,
}));

vi.mock("@/lib/same-day-context", () => ({
  loadSameDayRecordContext: async () => null,
}));
vi.mock("@/lib/state-edit-access", () => ({
  canEditCompetitorStates: async () => ({ allowed: false, userId: null }),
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

vi.mock("@/lib/enrich", () => ({
  enrichLiveRoundDetails,
  prefetchPersonLookups: async () => {},
  getPersonStateMap: async () => new Map(),
  getPersonStateOverrideMap: async () => new Map(),
}));

vi.mock("@/lib/public-wcif", () => ({
  getPublicWcif,
}));

import { clearRoundDetailsCache } from "@/lib/round-details-cache";
import { GET } from "./route";

const meta = {
  id: "Foo2026",
  name: "Foo 2026",
  scoretakingSoftware: "internal" as const,
  startDate: "2026-01-01",
  endDate: "2026-01-02",
  city: "CDMX",
  venue: "Venue",
};

function request(competitionId: string, query = "") {
  return GET(
    new NextRequest(
      `http://localhost/api/live/x/person-results${query ? `?${query}` : ""}`,
    ),
    {
      params: Promise.resolve({ competitionId }),
    },
  );
}

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  getPublicWcif.mockResolvedValue({
    persons: [
      {
        name: "Ada",
        wcaId: "2015ADAM01",
        registrantId: 1,
        countryIso2: "MX",
        registration: { isCompeting: true },
      },
    ],
  });
});

afterEach(() => {
  clearRoundDetailsCache();
  fetchLiveCompetitionMeta.mockReset();
  fetchLiveRounds.mockReset();
  fetchLiveRoundDetails.mockReset();
  enrichLiveRoundDetails.mockReset();
  getPublicWcif.mockReset();
  vi.restoreAllMocks();
});

describe("GET /api/live/[competitionId]/person-results", () => {
  it("returns 422 for classic WCA Live", async () => {
    fetchLiveCompetitionMeta.mockResolvedValue({
      ...meta,
      scoretakingSoftware: "wca_live",
    });

    const response = await request("Foo2026", "wcaId=2015ADAM01");
    expect(response.status).toBe(422);
    expect(fetchLiveRounds).not.toHaveBeenCalled();
  });

  it("returns persons and skips round details when no rounds have progress", async () => {
    fetchLiveCompetitionMeta.mockResolvedValue(meta);
    fetchLiveRounds.mockResolvedValue({ rounds: [] });

    const response = await request("Foo2026");
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.data.persons).toHaveLength(1);
    expect(body.data.persons[0].hasResults).toBe(false);
    expect(body.data.results).toEqual([]);
    expect(fetchLiveRoundDetails).not.toHaveBeenCalled();
  });

  it("rejects invalid registrantId", async () => {
    fetchLiveCompetitionMeta.mockResolvedValue(meta);

    const response = await request("Foo2026", "registrantId=abc");
    expect(response.status).toBe(400);
  });

  it("filters results for a wcaId", async () => {
    fetchLiveCompetitionMeta.mockResolvedValue(meta);
    fetchLiveRounds.mockResolvedValue({
      rounds: [
        {
          id: "333-r1",
          format: "a",
          state: "locked",
          completed_competitors: 1,
          total_competitors: 1,
        },
      ],
    });
    fetchLiveRoundDetails.mockResolvedValue({
      id: "333-r1",
      format: "a",
      state: "locked",
      round_id: 1,
      competitors: [
        {
          id: 1,
          user_id: 1,
          registrant_id: 1,
          name: "Ada",
          country_iso2: "MX",
          wca_id: "2015ADAM01",
        },
      ],
      results: [
        {
          global_pos: 1,
          local_pos: 1,
          registration_id: 1,
          best: 1000,
          average: 1200,
          single_record_tag: null,
          average_record_tag: null,
          advancing: false,
          advancing_questionable: false,
          last_attempt_entered_at: null,
          event_id: "333",
          attempts: [{ attempt_number: 1, value: 1000 }],
          result_id: 1,
          round_wcif_id: "333-r1",
        },
      ],
    });
    enrichLiveRoundDetails.mockImplementation(async (round) => ({
      ...round,
      competitors: round.competitors.map((c: object) => ({
        ...c,
        stateId: null,
        stateName: null,
      })),
      results: round.results.map((r: Record<string, unknown>) => ({
        ...r,
        stateSingleRecord: null,
        stateAverageRecord: null,
      })),
      competitionName: meta.name,
      scoretakingSoftware: meta.scoretakingSoftware,
    }));

    const response = await request("Foo2026", "wcaId=2015ADAM01");
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.data.results).toHaveLength(1);
    expect(body.data.selected.wcaId).toBe("2015ADAM01");
  });

  it("returns a degraded payload when WCA rate-limits the rounds list", async () => {
    const { WcaLiveError } = await import("@/lib/wca-errors");
    fetchLiveCompetitionMeta.mockResolvedValue(meta);
    fetchLiveRounds.mockRejectedValue(
      new WcaLiveError("Failed to fetch live rounds for Foo2026: 429", 429),
    );

    const response = await request("Foo2026");
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.data.persons).toHaveLength(1);
    expect(body.data.results).toEqual([]);
  });
});
