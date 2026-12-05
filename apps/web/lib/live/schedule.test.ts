import { describe, expect, it } from "vitest";
import type { LiveRoundSummary } from "./types";
import {
  attachLiveRoundSchedules,
  extractLiveRoundSchedules,
  formatScheduleDayHeading,
  formatScheduleTimeRange,
  groupRoundsByScheduleDay,
  pickInitialScheduleDayKey,
  sortRoundsBySchedule,
} from "./schedule";

const round = (
  id: string,
  extras: Partial<LiveRoundSummary> = {},
): LiveRoundSummary => ({
  id,
  format: "a",
  state: "open",
  total_competitors: 10,
  completed_competitors: 0,
  ...extras,
});

describe("live schedule helpers", () => {
  const wcif = {
    schedule: {
      venues: [
        {
          timezone: "America/Tijuana",
          rooms: [
            {
              activities: [
                {
                  activityCode: "777-r1",
                  startTime: "2026-12-05T19:45:00Z",
                  endTime: "2026-12-05T20:30:00Z",
                },
                {
                  activityCode: "minx-r1",
                  startTime: "2026-12-06T00:00:00Z",
                  endTime: "2026-12-06T00:45:00Z",
                },
                {
                  activityCode: "333-r1",
                  startTime: "2026-12-06T20:45:00Z",
                  endTime: "2026-12-06T21:30:00Z",
                  childActivities: [
                    {
                      activityCode: "333-r1-g1",
                      startTime: "2026-12-06T20:45:00Z",
                      endTime: "2026-12-06T21:05:00Z",
                    },
                  ],
                },
              ],
            },
          ],
        },
      ],
    },
  };

  it("extracts earliest/latest windows per round id", () => {
    const schedules = extractLiveRoundSchedules(wcif);
    expect(schedules.get("777-r1")).toMatchObject({
      startTime: "2026-12-05T19:45:00Z",
      endTime: "2026-12-05T20:30:00Z",
      timeZone: "America/Tijuana",
    });
    expect(schedules.get("minx-r1")?.dayKey).toBeTruthy();
    expect(schedules.get("333-r1")?.startTime).toBe("2026-12-06T20:45:00Z");
  });

  it("sorts and groups rounds by local schedule day", () => {
    const schedules = extractLiveRoundSchedules(wcif);
    const attached = attachLiveRoundSchedules(
      [round("333-r1"), round("777-r1"), round("minx-r1"), round("clock-r1")],
      schedules,
    );
    const sorted = sortRoundsBySchedule(attached);
    expect(sorted.map((r) => r.id)).toEqual([
      "777-r1",
      "minx-r1",
      "333-r1",
      "clock-r1",
    ]);

    const groups = groupRoundsByScheduleDay(attached);
    // 777-r1 and minx-r1 share the local Tijuana calendar day; 333-r1 is next day.
    expect(groups[0]?.rounds.map((r) => r.id)).toEqual(["777-r1", "minx-r1"]);
    expect(groups[1]?.rounds.map((r) => r.id)).toEqual(["333-r1"]);
    expect(groups.at(-1)?.dayKey).toBeNull();
    expect(groups.at(-1)?.rounds.map((r) => r.id)).toEqual(["clock-r1"]);
  });

  it("picks today's day when present", () => {
    const schedules = extractLiveRoundSchedules(wcif);
    const groups = groupRoundsByScheduleDay(
      attachLiveRoundSchedules(
        [round("777-r1"), round("minx-r1"), round("333-r1")],
        schedules,
      ),
    );
    expect(
      pickInitialScheduleDayKey(groups, new Date("2026-12-05T23:00:00Z")),
    ).toBe(groups[0]?.dayKey);
  });

  it("formats day heading and time ranges", () => {
    expect(formatScheduleDayHeading("2026-12-05")).toMatch(/diciembre/i);
    expect(
      formatScheduleTimeRange(
        "2026-12-05T19:45:00Z",
        "2026-12-05T20:30:00Z",
        "America/Mexico_City",
      ),
    ).toMatch(/1:45|13:45/);
  });
});
