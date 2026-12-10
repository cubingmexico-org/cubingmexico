import { eventNames } from "@workspace/shared/events";
import {
  parseRoundActivityCode,
  toLocalDateKey,
  type WcifLike,
} from "@workspace/shared/competition-round-dates";

export type LiveScheduleActivity = {
  /** Stable key for React lists. */
  key: string;
  activityCode: string;
  name: string;
  startTime: string;
  endTime: string;
  dayKey: string;
  timeZone: string;
  roomNames: string[];
  /** When this activity is a competition round, e.g. `333-r1`. */
  roundId: string | null;
};

export type LiveScheduleDayGroup = {
  dayKey: string;
  timeZone: string;
  activities: LiveScheduleActivity[];
};

type WcifActivity = {
  id?: number;
  name?: string;
  activityCode: string;
  startTime?: string;
  endTime?: string;
};

type WcifScheduleSource = WcifLike & {
  schedule?: {
    venues?: {
      name?: string;
      timezone?: string;
      rooms?: {
        name?: string;
        activities?: WcifActivity[];
      }[];
    }[];
  };
};

function roundCountsByEvent(
  wcif: WcifLike | null | undefined,
): Map<string, number> {
  const counts = new Map<string, number>();
  for (const event of wcif?.events ?? []) {
    counts.set(event.id, event.rounds?.length ?? 0);
  }
  return counts;
}

export function liveScheduleActivityTitle(
  activity: { activityCode: string; name?: string | null },
  roundCounts: Map<string, number>,
): string {
  const parsed = parseRoundActivityCode(activity.activityCode);
  if (parsed) {
    const eventName = eventNames[parsed.eventId] ?? parsed.eventId;
    const total = roundCounts.get(parsed.eventId);
    const round =
      total !== undefined && parsed.roundNumber === total && total > 0
        ? "Final"
        : `Ronda ${parsed.roundNumber}`;
    return `${eventName} · ${round}`;
  }
  const named = activity.name?.trim();
  if (named) return named;
  return activity.activityCode;
}

/**
 * Top-level WCIF schedule activities (child groups skipped), merged across
 * rooms that share the same activity code + window.
 */
export function extractFullLiveSchedule(wcif: unknown): LiveScheduleActivity[] {
  const data = wcif as WcifScheduleSource | null | undefined;
  const venues = data?.schedule?.venues ?? [];
  const roundCounts = roundCountsByEvent(data);

  const byKey = new Map<
    string,
    {
      activity: WcifActivity;
      startTime: string;
      endTime: string;
      timeZone: string;
      rooms: Set<string>;
    }
  >();

  for (const venue of venues) {
    const timeZone = venue.timezone?.trim() || "UTC";
    for (const room of venue.rooms ?? []) {
      for (const activity of room.activities ?? []) {
        if (!activity.startTime || !activity.endTime) continue;
        const mergeKey = `${activity.activityCode}|${activity.startTime}|${activity.endTime}`;
        const entry = byKey.get(mergeKey) ?? {
          activity,
          startTime: activity.startTime,
          endTime: activity.endTime,
          timeZone,
          rooms: new Set<string>(),
        };
        if (room.name) entry.rooms.add(room.name);
        byKey.set(mergeKey, entry);
      }
    }
  }

  const activities: LiveScheduleActivity[] = [];
  for (const [mergeKey, entry] of byKey) {
    const dayKey = toLocalDateKey(entry.startTime, entry.timeZone);
    if (!dayKey) continue;
    const parsed = parseRoundActivityCode(entry.activity.activityCode);
    const roundId = parsed ? `${parsed.eventId}-r${parsed.roundNumber}` : null;
    activities.push({
      key: mergeKey,
      activityCode: entry.activity.activityCode,
      name: liveScheduleActivityTitle(entry.activity, roundCounts),
      startTime: entry.startTime,
      endTime: entry.endTime,
      dayKey,
      timeZone: entry.timeZone,
      roomNames: [...entry.rooms].sort((a, b) => a.localeCompare(b)),
      roundId,
    });
  }

  return activities.sort((a, b) => a.startTime.localeCompare(b.startTime));
}

export function groupFullScheduleByDay(
  activities: LiveScheduleActivity[],
): LiveScheduleDayGroup[] {
  const byDay = new Map<string, LiveScheduleActivity[]>();

  for (const activity of activities) {
    const list = byDay.get(activity.dayKey) ?? [];
    list.push(activity);
    byDay.set(activity.dayKey, list);
  }

  return [...byDay.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([dayKey, dayActivities]) => ({
      dayKey,
      timeZone: dayActivities[0]?.timeZone ?? "UTC",
      activities: dayActivities,
    }));
}

/** Prefer today's day tab, else the first day. */
export function pickInitialFullScheduleDayKey(
  groups: LiveScheduleDayGroup[],
  now: Date = new Date(),
): string | null {
  if (groups.length === 0) return null;

  const todayKeys = new Set(
    groups
      .map((g) => toLocalDateKey(now.toISOString(), g.timeZone))
      .filter(Boolean),
  );

  for (const group of groups) {
    if (todayKeys.has(group.dayKey)) return group.dayKey;
  }

  return groups[0]?.dayKey ?? null;
}
