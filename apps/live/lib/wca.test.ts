import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const wcaFetch = vi.hoisted(() => vi.fn());

vi.mock("@workspace/wca", () => ({
  wcaFetch,
}));

import {
  clearWcaCooldown,
  fetchLiveCompetitionMeta,
  fetchLiveRoundDetails,
  fetchLiveRounds,
} from "./wca";

afterEach(() => {
  wcaFetch.mockReset();
  clearWcaCooldown();
});

describe("fetchLiveRounds", () => {
  it("returns empty rounds when WCA live is forbidden", async () => {
    wcaFetch.mockResolvedValue(new Response(null, { status: 403 }));

    await expect(
      fetchLiveRounds("CoralitoBahiadeBanderas2026"),
    ).resolves.toEqual({ rounds: [] });
  });

  it("returns empty rounds for missing live data", async () => {
    wcaFetch.mockResolvedValue(new Response(null, { status: 404 }));

    await expect(fetchLiveRounds("Missing2026")).resolves.toEqual({
      rounds: [],
    });
  });

  it("throws on unexpected upstream failures", async () => {
    wcaFetch.mockResolvedValue(new Response(null, { status: 500 }));

    await expect(fetchLiveRounds("Foo2026")).rejects.toThrow(
      "Failed to fetch live rounds for Foo2026: 500",
    );
  });

  it("fails fast with 429 while the rate-limit cooldown is active", async () => {
    wcaFetch.mockResolvedValue(new Response(null, { status: 429 }));

    await expect(fetchLiveRounds("Foo2026")).rejects.toThrow(
      "Failed to fetch live rounds for Foo2026: 429",
    );
    wcaFetch.mockClear();

    await expect(fetchLiveRounds("Bar2026")).rejects.toThrow(
      "Failed to fetch live rounds for Bar2026: 429",
    );
    expect(wcaFetch).not.toHaveBeenCalled();
  });
});

describe("fetchLiveCompetitionMeta", () => {
  it("parses registration fields used by on-the-spot registration", async () => {
    wcaFetch.mockResolvedValue(
      Response.json({
        id: "EnguasadosenNayarit2026",
        name: "Enguasados en Nayarit 2026",
        scoretaking_software: "internal",
        start_date: "2026-12-12",
        end_date: "2026-12-13",
        city: "Tepic, Nayarit",
        venue: "Ciudad de las Artes Indígenas",
        registration_open: "2026-11-17T00:00:00.000Z",
        registration_close: "2026-12-07T05:59:00.000Z",
        on_the_spot_registration: true,
        cancelled_at: null,
        use_wca_registration: true,
        "registration_full?": false,
      }),
    );

    await expect(
      fetchLiveCompetitionMeta("EnguasadosenNayarit2026"),
    ).resolves.toEqual({
      id: "EnguasadosenNayarit2026",
      name: "Enguasados en Nayarit 2026",
      scoretakingSoftware: "internal",
      startDate: "2026-12-12",
      endDate: "2026-12-13",
      city: "Tepic, Nayarit",
      venue: "Ciudad de las Artes Indígenas",
      registrationOpen: "2026-11-17T00:00:00.000Z",
      registrationClose: "2026-12-07T05:59:00.000Z",
      onTheSpotRegistration: true,
      registrationFull: false,
      cancelledAt: null,
      useWcaRegistration: true,
    });
  });
});

describe("fetchLiveRoundDetails", () => {
  it("returns null when WCA live is forbidden", async () => {
    wcaFetch.mockResolvedValue(new Response(null, { status: 403 }));

    await expect(
      fetchLiveRoundDetails("CoralitoBahiadeBanderas2026", "333-r1"),
    ).resolves.toBeNull();
  });
});
