import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ cacheLife: () => undefined }));

const withDbRetry = vi.hoisted(() => vi.fn());
const fetchLiveCompetitionMeta = vi.hoisted(() => vi.fn());
const reportError = vi.hoisted(() => vi.fn());

vi.mock("@workspace/db", () => ({ db: {}, withDbRetry }));
vi.mock("@workspace/db/schema", () => ({ competition: {} }));
vi.mock("drizzle-orm", () => ({
  and: () => undefined,
  eq: () => undefined,
  gte: () => undefined,
  lte: () => undefined,
  ne: () => undefined,
}));
vi.mock("@/lib/public-wcif", () => ({
  getPublicWcif: vi.fn().mockResolvedValue({}),
}));
vi.mock("@workspace/shared/competition-round-dates", () => ({
  extractRoundEndDayKeysByRoundId: () => new Map([["333-r1", "2026-12-19"]]),
}));
vi.mock("@workspace/shared/report-error", () => ({ reportError }));
vi.mock("./wca", () => ({ fetchLiveCompetitionMeta }));
vi.mock("./enrich", () => ({}));
vi.mock("./aggregate", () => ({}));
vi.mock("./round-details-cache", () => ({}));

import { WcaLiveError } from "./wca-errors";
import { loadSameDayRecordContext } from "./same-day-context";

let competitionCounter = 0;

beforeEach(() => {
  reportError.mockReset();
  fetchLiveCompetitionMeta.mockReset();
  withDbRetry.mockReset();
  withDbRetry
    .mockResolvedValueOnce([{ startDate: "2026-12-19", endDate: "2026-12-19" }])
    .mockResolvedValueOnce([{ id: "Other2026" }]);
});

function nextCompetitionId() {
  competitionCounter += 1;
  return `Current${competitionCounter}`;
}

describe("loadSameDayRecordContext", () => {
  it("does not report a rate-limited overlapping competition", async () => {
    fetchLiveCompetitionMeta.mockRejectedValue(
      new WcaLiveError("Too Many Requests", 429),
    );

    const context = await loadSameDayRecordContext(nextCompetitionId());

    expect(context?.reference).toEqual([]);
    expect(reportError).not.toHaveBeenCalled();
  });

  it("reports other failures with the overlapping competition's id", async () => {
    const error = new WcaLiveError("Internal Server Error", 500);
    fetchLiveCompetitionMeta.mockRejectedValue(error);

    const context = await loadSameDayRecordContext(nextCompetitionId());

    expect(context?.reference).toEqual([]);
    expect(reportError).toHaveBeenCalledWith(error, {
      competitionId: "Other2026",
    });
  });
});
