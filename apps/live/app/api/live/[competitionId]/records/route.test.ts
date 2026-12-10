import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const fetchLiveCompetitionMeta = vi.hoisted(() => vi.fn());
const fetchLiveRounds = vi.hoisted(() => vi.fn());
const fetchLiveRoundDetails = vi.hoisted(() => vi.fn());
const enrichLiveRoundDetails = vi.hoisted(() => vi.fn());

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
vi.mock("@/lib/enrich", () => ({
  enrichLiveRoundDetails,
  prefetchPersonLookups: async () => {},
}));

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

function request(competitionId: string) {
  return GET(new NextRequest("http://localhost/api/live/x/records"), {
    params: Promise.resolve({ competitionId }),
  });
}

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  fetchLiveCompetitionMeta.mockReset();
  fetchLiveRounds.mockReset();
  fetchLiveRoundDetails.mockReset();
  enrichLiveRoundDetails.mockReset();
  vi.restoreAllMocks();
});

describe("GET /api/live/[competitionId]/records", () => {
  it("returns 422 for classic WCA Live", async () => {
    fetchLiveCompetitionMeta.mockResolvedValue({
      ...meta,
      scoretakingSoftware: "wca_live",
    });

    const response = await request("Foo2026");
    expect(response.status).toBe(422);
    expect(fetchLiveRounds).not.toHaveBeenCalled();
  });

  it("returns records collected from enriched rounds", async () => {
    fetchLiveCompetitionMeta.mockResolvedValue(meta);
    fetchLiveRounds.mockResolvedValue({
      rounds: [
        {
          id: "333-r1",
          format: "a",
          state: "open",
          completed_competitors: 2,
          total_competitors: 10,
        },
      ],
    });
    fetchLiveRoundDetails.mockResolvedValue({
      id: "333-r1",
      format: "a",
      state: "open",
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
          best: 900,
          average: 1100,
          single_record_tag: "NR",
          average_record_tag: null,
          advancing: false,
          advancing_questionable: false,
          last_attempt_entered_at: null,
          event_id: "333",
          attempts: [{ attempt_number: 1, value: 900 }],
          result_id: 1,
          round_wcif_id: "333-r1",
        },
      ],
    });
    enrichLiveRoundDetails.mockImplementation(async (round) => ({
      ...round,
      competitors: round.competitors.map((c: object) => ({
        ...c,
        stateId: "CMX",
        stateName: "Ciudad de México",
      })),
      results: round.results.map((r: Record<string, unknown>) => ({
        ...r,
        stateSingleRecord: null,
        stateAverageRecord: "SR",
      })),
      competitionName: meta.name,
      scoretakingSoftware: meta.scoretakingSoftware,
    }));

    const response = await request("Foo2026");
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.success).toBe(true);
    expect(body.data.records.length).toBeGreaterThanOrEqual(1);
    expect(
      body.data.records.some(
        (r: { regionalTag: string | null }) => r.regionalTag === "NR",
      ),
    ).toBe(true);
  });
});
