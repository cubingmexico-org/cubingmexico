import { describe, expect, it } from "vitest";
import {
  extractFullLiveSchedule,
  groupFullScheduleByDay,
  liveScheduleActivityTitle,
  pickInitialFullScheduleDayKey,
} from "./full-schedule";

describe("full live schedule", () => {
  const wcif = {
    events: [
      { id: "333", rounds: [{ id: "333-r1" }, { id: "333-r2" }] },
      { id: "777", rounds: [{ id: "777-r1" }] },
    ],
    schedule: {
      venues: [
        {
          timezone: "America/Mexico_City",
          rooms: [
            {
              name: "Sala Principal",
              activities: [
                {
                  activityCode: "other-registration",
                  name: "Registro",
                  startTime: "2026-01-01T14:00:00Z",
                  endTime: "2026-01-01T15:00:00Z",
                },
                {
                  activityCode: "777-r1",
                  startTime: "2026-01-01T15:00:00Z",
                  endTime: "2026-01-01T16:00:00Z",
                },
                {
                  activityCode: "333-r1",
                  startTime: "2026-01-01T16:00:00Z",
                  endTime: "2026-01-01T17:00:00Z",
                  childActivities: [
                    {
                      activityCode: "333-r1-g1",
                      startTime: "2026-01-01T16:00:00Z",
                      endTime: "2026-01-01T16:30:00Z",
                    },
                  ],
                },
                {
                  activityCode: "other-lunch",
                  name: "Comida",
                  startTime: "2026-01-01T17:00:00Z",
                  endTime: "2026-01-01T18:00:00Z",
                },
                {
                  activityCode: "333-r2",
                  startTime: "2026-01-02T16:00:00Z",
                  endTime: "2026-01-02T17:00:00Z",
                },
              ],
            },
            {
              name: "Sala Secundaria",
              activities: [
                {
                  activityCode: "333-r1",
                  startTime: "2026-01-01T16:00:00Z",
                  endTime: "2026-01-01T17:00:00Z",
                },
              ],
            },
          ],
        },
      ],
    },
  };

  it("extracts top-level activities including non-rounds and merges rooms", () => {
    const activities = extractFullLiveSchedule(wcif);

    expect(activities.map((a) => a.activityCode)).toEqual([
      "other-registration",
      "777-r1",
      "333-r1",
      "other-lunch",
      "333-r2",
    ]);

    const three = activities.find((a) => a.activityCode === "333-r1");
    expect(three?.roundId).toBe("333-r1");
    expect(three?.roomNames).toEqual(["Sala Principal", "Sala Secundaria"]);
    expect(three?.name).toContain("Ronda 1");

    const final = activities.find((a) => a.activityCode === "333-r2");
    expect(final?.name).toContain("Final");

    const lunch = activities.find((a) => a.activityCode === "other-lunch");
    expect(lunch?.roundId).toBeNull();
    expect(lunch?.name).toBe("Comida");
  });

  it("groups by local day and prefers today when picking initial tab", () => {
    const activities = extractFullLiveSchedule(wcif);
    const groups = groupFullScheduleByDay(activities);
    expect(groups).toHaveLength(2);
    expect(groups[0]?.dayKey).toBeTruthy();
    expect(groups[0]?.activities.length).toBeGreaterThan(0);

    const firstDay = groups[0]!.dayKey;
    expect(pickInitialFullScheduleDayKey(groups, new Date("2020-01-01"))).toBe(
      firstDay,
    );
  });

  it("titles rounds from event names and totals", () => {
    const counts = new Map([
      ["333", 2],
      ["777", 1],
    ]);
    expect(
      liveScheduleActivityTitle({ activityCode: "333-r2" }, counts),
    ).toContain("Final");
    expect(
      liveScheduleActivityTitle(
        { activityCode: "other-x", name: "Staff meeting" },
        counts,
      ),
    ).toBe("Staff meeting");
  });

  it("returns empty when WCIF has no schedule", () => {
    expect(extractFullLiveSchedule(null)).toEqual([]);
    expect(extractFullLiveSchedule({})).toEqual([]);
  });
});
