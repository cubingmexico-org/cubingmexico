import { describe, expect, it, vi } from "vitest";
import type { InProgressLiveCompetition } from "@workspace/shared/live-queries";
import type { LiveRecordEntry } from "./aggregate";

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({
  cacheLife: vi.fn(),
  cacheTag: vi.fn(),
}));
vi.mock("@workspace/shared/live-queries", () => ({
  getInProgressLiveCompetitions: vi.fn(),
  getRecentPastLiveCompetitions: vi.fn(),
}));
vi.mock("./build-records-payload", () => ({
  buildLiveRecordsPayload: vi.fn(),
}));

import {
  aggregateRecentLiveRecords,
  MAX_RECENT_COMPETITIONS,
} from "./recent-records";

function makeComp(id: string, endDate: string): InProgressLiveCompetition {
  return {
    id,
    name: `Comp ${id}`,
    logo: null,
    stateName: "Jalisco",
    startDate: new Date(`${endDate}T00:00:00.000Z`),
    endDate: new Date(`${endDate}T00:00:00.000Z`),
    cityName: "Guadalajara",
  };
}

function makeRecord(overrides: {
  resultId: number;
  eventId?: string;
  sortTag?: string;
  lastAttemptEnteredAt?: string | null;
  resultType?: "single" | "average";
}): LiveRecordEntry {
  const eventId = overrides.eventId ?? "333";
  const sortTag = overrides.sortTag ?? "SR";
  return {
    eventId,
    eventName: eventId,
    roundId: `${eventId}-r1`,
    roundLabel: `${eventId} R1`,
    resultType: overrides.resultType ?? "single",
    value: 500,
    regionalTag: sortTag === "NR" || sortTag === "WR" ? sortTag : null,
    stateTag: sortTag === "SR" ? "SR" : null,
    femaleTag: null,
    sortTag,
    result: {
      global_pos: 1,
      local_pos: 1,
      registration_id: overrides.resultId,
      best: 500,
      average: 600,
      single_record_tag: sortTag === "NR" || sortTag === "WR" ? sortTag : null,
      average_record_tag: null,
      advancing: false,
      advancing_questionable: false,
      last_attempt_entered_at: overrides.lastAttemptEnteredAt ?? null,
      event_id: eventId,
      attempts: [],
      result_id: overrides.resultId,
      round_wcif_id: `${eventId}-r1`,
      stateSingleRecord: sortTag === "SR" ? "SR" : null,
      stateAverageRecord: null,
    },
    competitor: null,
  };
}

describe("aggregateRecentLiveRecords", () => {
  it("sorts by last_attempt_entered_at desc, then endDate desc, then record strength", async () => {
    const inProgress = [makeComp("LiveComp2026", "2026-12-23")];
    const recent = [makeComp("PastComp2026", "2026-12-20")];

    const loader = vi.fn(async (id: string) => {
      if (id === "LiveComp2026") {
        return {
          records: [
            makeRecord({
              resultId: 1,
              sortTag: "SR",
              lastAttemptEnteredAt: "2026-12-23T12:00:00Z",
            }),
            makeRecord({
              resultId: 2,
              sortTag: "NR",
              lastAttemptEnteredAt: "2026-12-23T15:00:00Z",
            }),
          ],
        };
      }
      return {
        records: [
          makeRecord({
            resultId: 3,
            sortTag: "WR",
            lastAttemptEnteredAt: null,
          }),
          makeRecord({
            resultId: 4,
            sortTag: "SR",
            lastAttemptEnteredAt: null,
          }),
        ],
      };
    });

    const records = await aggregateRecentLiveRecords(
      inProgress,
      recent,
      loader,
    );

    expect(records.map((r) => r.result.result_id)).toEqual([2, 1, 3, 4]);
    expect(records[0]?.isInProgress).toBe(true);
    expect(records[2]?.isInProgress).toBe(false);
  });

  it("ignores competitions whose record fetch rejects and caps recent competitions and total records", async () => {
    const recent = Array.from({ length: MAX_RECENT_COMPETITIONS + 2 }, (_, i) =>
      makeComp(`Comp${i}`, `2026-12-${String(20 - i).padStart(2, "0")}`),
    );

    const loader = vi.fn(async (id: string) => {
      if (id === "Comp1") {
        throw new Error("429 Too Many Requests");
      }
      return {
        records: [
          makeRecord({
            resultId: Number(id.replace("Comp", "")) + 10,
            lastAttemptEnteredAt: null,
          }),
        ],
      };
    });

    const records = await aggregateRecentLiveRecords([], recent, loader, 2);

    expect(loader).toHaveBeenCalledTimes(MAX_RECENT_COMPETITIONS);
    expect(records).toHaveLength(2);
    expect(records.map((r) => r.competitionId)).toEqual(["Comp0", "Comp2"]);
  });
});
