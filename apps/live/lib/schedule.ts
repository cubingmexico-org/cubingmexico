import {
  parseRoundActivityCode,
  toLocalDateKey,
  type WcifLike,
} from "@workspace/shared/competition-round-dates";
import type { LiveRoundSummary } from "./types";

export type LiveRoundSchedule = {
  /** ISO start of the earliest schedule activity for this round. */
  startTime: string;
  /** ISO end of the latest schedule activity for this round. */
  endTime: string;
  /** Local calendar day YYYY-MM-DD in the venue timezone. */
  dayKey: string;
  timeZone: string;
};

export type ScheduledLiveRound = LiveRoundSummary & {
  schedule: LiveRoundSchedule | null;
  /** Sibling dual-round ids from WCIF `linkedRounds` (excluding self). */
  linkedRoundIds?: string[];
};

export type LiveScheduleDayGroup = {
  dayKey: string | null;
  timeZone: string | null;
  rounds: ScheduledLiveRound[];
};

type WcifActivity = {
  activityCode: string;
  startTime?: string;
  endTime?: string;
  childActivities?: WcifActivity[];
};

type MutableWindow = {
  startTime: string;
  endTime: string;
  timeZone: string;
};

function walkRoundWindows(
  activities: WcifActivity[] | undefined,
  timeZone: string,
  acc: Map<string, MutableWindow>,
) {
  if (!activities) return;

  for (const activity of activities) {
    const parsed = parseRoundActivityCode(activity.activityCode);
    if (parsed && activity.startTime && activity.endTime) {
      const roundId = `${parsed.eventId}-r${parsed.roundNumber}`;
      const prev = acc.get(roundId);
      if (!prev) {
        acc.set(roundId, {
          startTime: activity.startTime,
          endTime: activity.endTime,
          timeZone,
        });
      } else {
        if (activity.startTime < prev.startTime) {
          prev.startTime = activity.startTime;
        }
        if (activity.endTime > prev.endTime) {
          prev.endTime = activity.endTime;
        }
      }
    }
    walkRoundWindows(activity.childActivities, timeZone, acc);
  }
}

/** Map of WCIF round id (`333-r1`) → earliest/latest schedule window. */
export function extractLiveRoundSchedules(
  wcif: WcifLike | null | undefined,
): Map<string, LiveRoundSchedule> {
  const windows = new Map<string, MutableWindow>();
  for (const venue of wcif?.schedule?.venues ?? []) {
    const timeZone = venue.timezone?.trim() || "UTC";
    for (const room of venue.rooms ?? []) {
      walkRoundWindows(room.activities, timeZone, windows);
    }
  }

  const out = new Map<string, LiveRoundSchedule>();
  for (const [roundId, window] of windows) {
    const dayKey = toLocalDateKey(window.startTime, window.timeZone);
    if (!dayKey) continue;
    out.set(roundId, {
      startTime: window.startTime,
      endTime: window.endTime,
      dayKey,
      timeZone: window.timeZone,
    });
  }
  return out;
}

export function attachLiveRoundSchedules(
  rounds: LiveRoundSummary[],
  schedules: Map<string, LiveRoundSchedule>,
): ScheduledLiveRound[] {
  return rounds.map((round) => ({
    ...round,
    schedule: schedules.get(round.id) ?? null,
  }));
}

function compareScheduledRounds(a: ScheduledLiveRound, b: ScheduledLiveRound) {
  const aStart = a.schedule?.startTime;
  const bStart = b.schedule?.startTime;
  if (aStart && bStart) {
    const byTime = aStart.localeCompare(bStart);
    if (byTime !== 0) return byTime;
  } else if (aStart) {
    return -1;
  } else if (bStart) {
    return 1;
  }
  return a.id.localeCompare(b.id);
}

/** Sort by schedule start time; rounds without schedule go last. */
export function sortRoundsBySchedule(
  rounds: ScheduledLiveRound[],
): ScheduledLiveRound[] {
  return [...rounds].sort(compareScheduledRounds);
}

/**
 * Group rounds by local schedule day (venue timezone), each day sorted by
 * start time. Unscheduled rounds land in a final group with `dayKey: null`.
 */
export function groupRoundsByScheduleDay(
  rounds: ScheduledLiveRound[],
): LiveScheduleDayGroup[] {
  const byDay = new Map<string, ScheduledLiveRound[]>();
  const unscheduled: ScheduledLiveRound[] = [];
  let timeZone: string | null = null;

  for (const round of sortRoundsBySchedule(rounds)) {
    const schedule = round.schedule;
    if (!schedule) {
      unscheduled.push(round);
      continue;
    }
    timeZone ??= schedule.timeZone;
    const list = byDay.get(schedule.dayKey) ?? [];
    list.push(round);
    byDay.set(schedule.dayKey, list);
  }

  const groups: LiveScheduleDayGroup[] = [...byDay.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([dayKey, dayRounds]) => ({
      dayKey,
      timeZone: dayRounds[0]?.schedule?.timeZone ?? timeZone,
      rounds: dayRounds,
    }));

  if (unscheduled.length > 0) {
    groups.push({ dayKey: null, timeZone: null, rounds: unscheduled });
  }

  return groups;
}

/** Prefer today's day tab, else the first day that still has unfinished rounds, else first. */
export function pickInitialScheduleDayKey(
  groups: LiveScheduleDayGroup[],
  now: Date = new Date(),
): string | null {
  const dated = groups.filter((g) => g.dayKey != null);
  if (dated.length === 0) return null;

  const todayKeys = new Set(
    dated
      .map((g) => {
        const tz = g.timeZone ?? "UTC";
        return toLocalDateKey(now.toISOString(), tz);
      })
      .filter(Boolean),
  );

  for (const group of dated) {
    if (group.dayKey && todayKeys.has(group.dayKey)) return group.dayKey;
  }

  return dated[0]?.dayKey ?? null;
}

export function formatScheduleDayHeading(dayKey: string): string {
  // Noon UTC keeps the calendar day stable for YYYY-MM-DD keys.
  const date = new Date(`${dayKey}T12:00:00.000Z`);
  try {
    return new Intl.DateTimeFormat("es-MX", {
      weekday: "long",
      day: "numeric",
      month: "long",
      timeZone: "UTC",
    }).format(date);
  } catch {
    return dayKey;
  }
}

export function formatScheduleTimeRange(
  startTime: string,
  endTime: string,
  timeZone: string,
): string {
  try {
    const formatter = new Intl.DateTimeFormat("es-MX", {
      hour: "numeric",
      minute: "2-digit",
      timeZone,
    });
    return `${formatter.format(new Date(startTime))} – ${formatter.format(new Date(endTime))}`;
  } catch {
    return "";
  }
}
