import { beforeEach, describe, expect, it } from "vitest";
import {
  insertCompetition,
  insertEvent,
  insertPerson,
  insertResult,
} from "@/test/factories";
import {
  areMexicanYearResultsComplete,
  isSummaryYearPublished,
} from "./summary-year-complete";

const ANA = "2015AAAA01";

beforeEach(async () => {
  await insertEvent({ id: "333", rank: 10 });
  await insertPerson({ wcaId: ANA });
});

describe("areMexicanYearResultsComplete", () => {
  it("is false when the year has no Mexican competitions", async () => {
    expect(await areMexicanYearResultsComplete(2026)).toBe(false);
  });

  it("is false while any non-cancelled Mexican competition lacks results", async () => {
    await insertCompetition({
      id: "Done2026",
      startDate: new Date("2026-03-01T00:00:00Z"),
    });
    await insertCompetition({
      id: "Pending2026",
      startDate: new Date("2026-12-15T00:00:00Z"),
    });
    await insertResult({
      id: "r1",
      competitionId: "Done2026",
      eventId: "333",
      personId: ANA,
      best: 1000,
      average: 1200,
    });

    expect(await areMexicanYearResultsComplete(2026)).toBe(false);
  });

  it("is true once every non-cancelled Mexican competition has results", async () => {
    await insertCompetition({
      id: "Done2026",
      startDate: new Date("2026-03-01T00:00:00Z"),
    });
    await insertCompetition({
      id: "Last2026",
      startDate: new Date("2026-12-15T00:00:00Z"),
    });
    await insertCompetition({
      id: "Cancelled2026",
      startDate: new Date("2026-12-20T00:00:00Z"),
      cancelled: true,
    });
    await insertResult({
      id: "r1",
      competitionId: "Done2026",
      eventId: "333",
      personId: ANA,
      best: 1000,
      average: 1200,
    });
    await insertResult({
      id: "r2",
      competitionId: "Last2026",
      eventId: "333",
      personId: ANA,
      best: 900,
      average: 1100,
    });

    expect(await areMexicanYearResultsComplete(2026)).toBe(true);
  });

  it("ignores non-Mexican competitions", async () => {
    await insertCompetition({
      id: "USA2026",
      countryId: "USA",
      startDate: new Date("2026-12-01T00:00:00Z"),
    });
    await insertCompetition({
      id: "Mexico2026",
      startDate: new Date("2026-06-01T00:00:00Z"),
    });
    await insertResult({
      id: "r1",
      competitionId: "Mexico2026",
      eventId: "333",
      personId: ANA,
      best: 1000,
      average: 1200,
    });

    expect(await areMexicanYearResultsComplete(2026)).toBe(true);
  });
});

describe("isSummaryYearPublished", () => {
  it("keeps future years locked even when empty", async () => {
    expect(
      await isSummaryYearPublished(2099, new Date("2026-12-31T12:00:00Z")),
    ).toBe(false);
  });

  it("publishes a past/current year only after Mexican results are complete", async () => {
    expect(
      await isSummaryYearPublished(2026, new Date("2026-12-19T12:00:00Z")),
    ).toBe(false);

    await insertCompetition({
      id: "Mexico2026",
      startDate: new Date("2026-11-01T00:00:00Z"),
    });
    expect(await areMexicanYearResultsComplete(2026)).toBe(false);

    await insertResult({
      id: "r1",
      competitionId: "Mexico2026",
      eventId: "333",
      personId: ANA,
      best: 1000,
      average: 1200,
    });
    expect(
      await isSummaryYearPublished(2026, new Date("2026-12-19T12:00:00Z")),
    ).toBe(true);
  });
});
