import { describe, expect, it } from "vitest";
import { LIVE_CACHE_HEADERS, liveCacheHeaders } from "./cache-headers";

describe("liveCacheHeaders", () => {
  it("uses the short cache while a competition is running or has no end date", () => {
    const tomorrow = new Date(Date.now() + 86_400_000)
      .toISOString()
      .slice(0, 10);
    expect(liveCacheHeaders({ endDate: tomorrow })).toBe(LIVE_CACHE_HEADERS);
    expect(liveCacheHeaders({ endDate: null })).toBe(LIVE_CACHE_HEADERS);
  });

  it("caches for an hour once the competition is finished", () => {
    expect(liveCacheHeaders({ endDate: "2020-01-02" })["Cache-Control"]).toBe(
      "public, s-maxage=3600, stale-while-revalidate=86400",
    );
  });
});
