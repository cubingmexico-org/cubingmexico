import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const fetchLiveCompetitionMeta = vi.hoisted(() => vi.fn());
const fetchLiveRounds = vi.hoisted(() => vi.fn());
const fetchLiveRoundDetails = vi.hoisted(() => vi.fn());
const enrichLiveRoundDetails = vi.hoisted(() => vi.fn());
const canManageCheckIn = vi.hoisted(() => vi.fn());
const getAuthorizedBirthdates = vi.hoisted(() => vi.fn());
const getPublicWcif = vi.hoisted(() => vi.fn());
const wcaIdsWithPriorResults = vi.hoisted(() => vi.fn());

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
vi.mock("@/lib/check-in-access", () => ({ canManageCheckIn }));
vi.mock("@/lib/authorized-birthdates", () => ({ getAuthorizedBirthdates }));
vi.mock("@/lib/public-wcif", () => ({ getPublicWcif }));
vi.mock("@workspace/shared/prior-results", () => ({
  wcaIdsWithPriorResults,
}));
vi.mock("@workspace/shared/wca-wcif", () => ({
  WCA_TOKEN_ERROR:
    "No se pudo obtener el token de WCA. Cierra sesión y vuelve a entrar con permisos de manage_competitions.",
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

const FINISHED_HEADERS = "public, s-maxage=3600, stale-while-revalidate=86400";

function request(competitionId: string, query = "") {
  return GET(new NextRequest(`http://localhost/api/live/x/podiums${query}`), {
    params: Promise.resolve({ competitionId }),
  });
}

/** Final with two competitors; `localPos` is each competitor's place. */
function finalRound(entries: { id: number; name: string; localPos: number }[]) {
  return {
    id: "333-r2",
    format: "a",
    state: "locked",
    round_id: 2,
    competitors: entries.map((e) => ({
      id: e.id,
      user_id: e.id,
      registrant_id: e.id,
      name: e.name,
      country_iso2: "MX",
      wca_id: null,
    })),
    results: entries.map((e) => ({
      global_pos: e.localPos,
      local_pos: e.localPos,
      registration_id: e.id,
      best: 1000 + e.id,
      average: 1200,
      single_record_tag: null,
      average_record_tag: null,
      advancing: false,
      advancing_questionable: false,
      last_attempt_entered_at: null,
      event_id: "333",
      attempts: [{ attempt_number: 1, value: 1000 }],
      result_id: 10 + e.id,
      round_wcif_id: "333-r2",
    })),
  };
}

function setUpFinal(entries: { id: number; name: string; localPos: number }[]) {
  fetchLiveCompetitionMeta.mockResolvedValue(meta);
  fetchLiveRounds.mockResolvedValue({
    rounds: [
      { id: "333-r1", format: "a", state: "locked" },
      { id: "333-r2", format: "a", state: "locked" },
    ],
  });
  fetchLiveRoundDetails.mockResolvedValue(finalRound(entries));
  enrichLiveRoundDetails.mockImplementation(async (round) => ({
    ...round,
    competitors: round.competitors.map((c: { id: number }) => ({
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
}

const TWO_COMPETITORS = [
  { id: 1, name: "Ada", localPos: 2 },
  { id: 2, name: "Bea", localPos: 1 },
];

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  getPublicWcif.mockResolvedValue(null);
  canManageCheckIn.mockResolvedValue({ allowed: false, userId: null });
  wcaIdsWithPriorResults.mockResolvedValue(new Set());
});

afterEach(() => {
  fetchLiveCompetitionMeta.mockReset();
  fetchLiveRounds.mockReset();
  fetchLiveRoundDetails.mockReset();
  enrichLiveRoundDetails.mockReset();
  canManageCheckIn.mockReset();
  getAuthorizedBirthdates.mockReset();
  getPublicWcif.mockReset();
  wcaIdsWithPriorResults.mockReset();
  vi.restoreAllMocks();
});

describe("GET /api/live/[competitionId]/podiums", () => {
  it("rejects empty competition ids", async () => {
    const response = await request("");
    expect(response.status).toBe(400);
  });

  it("returns 422 for classic WCA Live", async () => {
    fetchLiveCompetitionMeta.mockResolvedValue({
      ...meta,
      scoretakingSoftware: "wca_live",
    });

    const response = await request("Foo2026");
    const body = await response.json();

    expect(response.status).toBe(422);
    expect(body.code).toBe("wca_live");
    expect(fetchLiveRounds).not.toHaveBeenCalled();
  });

  it("returns podium groups with long cache headers for a finished competition", async () => {
    fetchLiveCompetitionMeta.mockResolvedValue(meta);
    fetchLiveRounds.mockResolvedValue({
      rounds: [
        { id: "333-r1", format: "a", state: "locked" },
        { id: "333-r2", format: "a", state: "locked" },
      ],
    });
    fetchLiveRoundDetails.mockResolvedValue({
      id: "333-r2",
      format: "a",
      state: "locked",
      round_id: 2,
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
          result_id: 10,
          round_wcif_id: "333-r2",
        },
      ],
    });
    enrichLiveRoundDetails.mockImplementation(async (round) => ({
      ...round,
      competitors: round.competitors.map((c: { id: number }) => ({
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

    const response = await request("Foo2026");
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe(FINISHED_HEADERS);
    expect(body.success).toBe(true);
    expect(body.data.groups).toHaveLength(1);
    expect(body.data.groups[0].entries[0].place).toBe(1);
    expect(fetchLiveRoundDetails).toHaveBeenCalledWith("Foo2026", "333-r2");
  });

  it("returns a female podium re-ranked among women, with public cache headers", async () => {
    setUpFinal(TWO_COMPETITORS);
    getPublicWcif.mockResolvedValue({
      persons: [
        { registrantId: 1, gender: "f" },
        { registrantId: 2, gender: "m" },
      ],
    });

    const response = await request("FemaleCup", "?podium=female");
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe(FINISHED_HEADERS);
    expect(body.data.groups[0].entries).toHaveLength(1);
    expect(body.data.groups[0].entries[0]).toMatchObject({
      place: 1,
      competitor: { name: "Ada" },
    });
    expect(getAuthorizedBirthdates).not.toHaveBeenCalled();
  });

  it("takes female podiums from first rounds when round=first", async () => {
    setUpFinal(TWO_COMPETITORS);
    fetchLiveRoundDetails.mockResolvedValue({
      ...finalRound(TWO_COMPETITORS),
      id: "333-r1",
      round_id: 1,
    });
    getPublicWcif.mockResolvedValue({
      persons: [
        { registrantId: 1, gender: "f" },
        { registrantId: 2, gender: "m" },
      ],
    });

    const response = await request("FemaleFirst", "?podium=female&round=first");
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(fetchLiveRoundDetails).toHaveBeenCalledWith("FemaleFirst", "333-r1");
    expect(body.data.groups[0].roundId).toBe("333-r1");
    expect(body.data.groups[0].entries[0]).toMatchObject({
      place: 1,
      competitor: { name: "Ada" },
    });
  });

  it("returns a newcomer podium filtered to competitors without a WCA ID", async () => {
    setUpFinal(TWO_COMPETITORS);
    fetchLiveRoundDetails.mockResolvedValue({
      ...finalRound(TWO_COMPETITORS),
      competitors: [
        {
          id: 1,
          user_id: 1,
          registrant_id: 1,
          name: "Ada",
          country_iso2: "MX",
          wca_id: null,
        },
        {
          id: 2,
          user_id: 2,
          registrant_id: 2,
          name: "Bea",
          country_iso2: "MX",
          wca_id: "2020BEAA01",
        },
      ],
    });

    const response = await request("NewcomerCup", "?podium=newcomer");
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe(FINISHED_HEADERS);
    expect(body.data.groups[0].entries).toHaveLength(1);
    expect(body.data.groups[0].entries[0]).toMatchObject({
      place: 1,
      competitor: { name: "Ada" },
    });
  });

  it("keeps newcomers who got a WCA ID after results were published", async () => {
    setUpFinal(TWO_COMPETITORS);
    fetchLiveRoundDetails.mockResolvedValue({
      ...finalRound(TWO_COMPETITORS),
      competitors: [
        {
          id: 1,
          user_id: 1,
          registrant_id: 1,
          name: "Ada",
          country_iso2: "MX",
          wca_id: "2026ADAA01",
        },
        {
          id: 2,
          user_id: 2,
          registrant_id: 2,
          name: "Bea",
          country_iso2: "MX",
          wca_id: "2026BEAA01",
        },
      ],
    });
    wcaIdsWithPriorResults.mockResolvedValue(new Set(["2026BEAA01"]));

    const response = await request("NewcomerIds", "?podium=newcomer");
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(wcaIdsWithPriorResults).toHaveBeenCalledWith(
      "NewcomerIds",
      new Date("2026-01-01T00:00:00.000Z"),
      ["2026ADAA01", "2026BEAA01"],
    );
    expect(body.data.groups[0].entries).toHaveLength(1);
    expect(body.data.groups[0].entries[0]).toMatchObject({
      place: 1,
      competitor: { name: "Ada" },
    });
  });

  it("returns 401 for an age podium when nobody is signed in", async () => {
    setUpFinal(TWO_COMPETITORS);

    const response = await request(
      "AgeAnon",
      "?podium=age&minAge=10&maxAge=12",
    );

    expect(response.status).toBe(401);
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    expect(getAuthorizedBirthdates).not.toHaveBeenCalled();
  });

  it("returns 403 for an age podium when the user cannot manage the competition", async () => {
    setUpFinal(TWO_COMPETITORS);
    canManageCheckIn.mockResolvedValue({
      allowed: false,
      userId: "2015ALEX01",
    });

    const response = await request(
      "AgeForbidden",
      "?podium=age&minAge=10&maxAge=12",
    );

    expect(response.status).toBe(403);
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    expect(getAuthorizedBirthdates).not.toHaveBeenCalled();
  });

  it("returns an age podium with private, no-store headers for organizers", async () => {
    setUpFinal([
      { id: 1, name: "Ada", localPos: 2 },
      { id: 2, name: "Bea", localPos: 1 },
    ]);
    canManageCheckIn.mockResolvedValue({ allowed: true, userId: "2015ORG01" });
    // Ada is 11 on the competition's end date (2026-01-02); Bea is 20.
    getAuthorizedBirthdates.mockResolvedValue(
      new Map([
        [1, "2014-06-01"],
        [2, "2005-06-01"],
      ]),
    );

    const response = await request("AgeOk", "?podium=age&minAge=10&maxAge=12");
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    expect(getAuthorizedBirthdates).toHaveBeenCalledWith("AgeOk");
    expect(body.data.groups[0].entries).toHaveLength(1);
    expect(body.data.groups[0].entries[0]).toMatchObject({
      place: 1,
      competitor: { name: "Ada" },
    });
  });

  it("returns 401 when the WCA token is missing for an age podium", async () => {
    setUpFinal(TWO_COMPETITORS);
    canManageCheckIn.mockResolvedValue({ allowed: true, userId: "2015ORG01" });
    getAuthorizedBirthdates.mockRejectedValue(
      new Error(
        "No se pudo obtener el token de WCA. Cierra sesión y vuelve a entrar con permisos de manage_competitions.",
      ),
    );

    const response = await request(
      "AgeNoToken",
      "?podium=age&minAge=10&maxAge=12",
    );

    expect(response.status).toBe(401);
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
  });

  it("rejects an age range that is reversed or out of bounds", async () => {
    for (const query of [
      "?podium=age&minAge=12&maxAge=10",
      "?podium=age&minAge=10&maxAge=200",
      "?podium=age&minAge=10",
      "?podium=unknown",
    ]) {
      const response = await request("BadRange", query);
      expect(response.status).toBe(400);
    }
    expect(canManageCheckIn).not.toHaveBeenCalled();
  });
});
