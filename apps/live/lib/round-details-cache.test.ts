import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const fetchLiveRoundDetails = vi.hoisted(() => vi.fn());
const fetchLiveRounds = vi.hoisted(() => vi.fn());

vi.mock("./wca", () => ({ fetchLiveRoundDetails, fetchLiveRounds }));

import {
  ROUND_DETAILS_FRESH_MS,
  ROUND_DETAILS_STALE_MS,
  clearRoundDetailsCache,
  fetchLiveRoundDetailsCached,
  fetchLiveRoundsResilient,
} from "./round-details-cache";

const round = (id: string) => ({ id }) as never;

beforeEach(() => {
  fetchLiveRoundDetails.mockReset();
  fetchLiveRounds.mockReset();
  clearRoundDetailsCache();
});

describe("fetchLiveRoundDetailsCached", () => {
  it("reuses a fresh response", async () => {
    fetchLiveRoundDetails.mockResolvedValue(round("333-r1"));
    let t = 1_000;
    const now = () => t;

    await fetchLiveRoundDetailsCached("C", "333-r1", now);
    t += ROUND_DETAILS_FRESH_MS - 1;
    await fetchLiveRoundDetailsCached("C", "333-r1", now);

    expect(fetchLiveRoundDetails).toHaveBeenCalledTimes(1);
  });

  it("refetches once the response is no longer fresh", async () => {
    fetchLiveRoundDetails.mockResolvedValue(round("333-r1"));
    let t = 1_000;
    const now = () => t;

    await fetchLiveRoundDetailsCached("C", "333-r1", now);
    t += ROUND_DETAILS_FRESH_MS;
    await fetchLiveRoundDetailsCached("C", "333-r1", now);

    expect(fetchLiveRoundDetails).toHaveBeenCalledTimes(2);
  });

  it("shares one in-flight request between concurrent callers", async () => {
    fetchLiveRoundDetails.mockResolvedValue(round("333-r1"));

    await Promise.all([
      fetchLiveRoundDetailsCached("C", "333-r1"),
      fetchLiveRoundDetailsCached("C", "333-r1"),
    ]);

    expect(fetchLiveRoundDetails).toHaveBeenCalledTimes(1);
  });

  it("serves the last good response when WCA fails (for example 429)", async () => {
    const good = round("333-r1");
    fetchLiveRoundDetails
      .mockResolvedValueOnce(good)
      .mockRejectedValueOnce(new Error("429"));
    let t = 1_000;
    const now = () => t;

    await fetchLiveRoundDetailsCached("C", "333-r1", now);
    t += ROUND_DETAILS_FRESH_MS + 1;

    await expect(fetchLiveRoundDetailsCached("C", "333-r1", now)).resolves.toBe(
      good,
    );
  });

  it("throws when there is nothing usable to fall back to", async () => {
    fetchLiveRoundDetails.mockRejectedValue(new Error("429"));

    await expect(fetchLiveRoundDetailsCached("C", "333-r1")).rejects.toThrow(
      "429",
    );
  });

  it("does not serve a response older than the stale limit", async () => {
    fetchLiveRoundDetails
      .mockResolvedValueOnce(round("333-r1"))
      .mockRejectedValueOnce(new Error("429"));
    let t = 1_000;
    const now = () => t;

    await fetchLiveRoundDetailsCached("C", "333-r1", now);
    t += ROUND_DETAILS_STALE_MS + 1;

    await expect(
      fetchLiveRoundDetailsCached("C", "333-r1", now),
    ).rejects.toThrow("429");
  });
});

describe("fetchLiveRoundsResilient", () => {
  it("always asks WCA when it works", async () => {
    fetchLiveRounds
      .mockResolvedValueOnce({ rounds: [{ id: "333-r1" }] })
      .mockResolvedValueOnce({ rounds: [{ id: "333-r1" }, { id: "333-r2" }] });

    await fetchLiveRoundsResilient("C");
    const second = await fetchLiveRoundsResilient("C");

    expect(second.rounds).toHaveLength(2);
  });

  it("serves the last good list when WCA fails (for example 429)", async () => {
    const good = { rounds: [{ id: "333-r1" }] };
    fetchLiveRounds
      .mockResolvedValueOnce(good)
      .mockRejectedValueOnce(new Error("429"));

    await fetchLiveRoundsResilient("C");
    await expect(fetchLiveRoundsResilient("C")).resolves.toBe(good);
  });

  it("throws when there is no previous list", async () => {
    fetchLiveRounds.mockRejectedValue(new Error("429"));
    await expect(fetchLiveRoundsResilient("C")).rejects.toThrow("429");
  });
});

describe("WCA request limit", () => {
  it("never runs more than 4 round requests at once", async () => {
    let active = 0;
    let peak = 0;
    fetchLiveRoundDetails.mockImplementation(async () => {
      active += 1;
      peak = Math.max(peak, active);
      await new Promise((resolve) => setTimeout(resolve, 5));
      active -= 1;
      return round("x");
    });

    await Promise.all(
      Array.from({ length: 12 }, (_, i) =>
        fetchLiveRoundDetailsCached("C", `333-r${i}`),
      ),
    );

    expect(fetchLiveRoundDetails).toHaveBeenCalledTimes(12);
    expect(peak).toBeLessThanOrEqual(4);
  });
});
