"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { cn } from "@workspace/ui/lib/utils";
import {
  groupFullScheduleByDay,
  pickInitialFullScheduleDayKey,
  type LiveScheduleActivity,
} from "@/lib/live/full-schedule";
import {
  formatScheduleDayHeading,
  formatScheduleTimeRange,
} from "@/lib/live/schedule";
import { liveRoundEventId } from "@/lib/live/format";

export function LiveScheduleView({
  competitionId,
  activities,
}: {
  competitionId: string;
  activities: LiveScheduleActivity[];
}) {
  const dayGroups = useMemo(
    () => groupFullScheduleByDay(activities),
    [activities],
  );

  const [selectedDayKey, setSelectedDayKey] = useState<string | null>(() =>
    pickInitialFullScheduleDayKey(dayGroups),
  );

  const activeDayKey =
    selectedDayKey && dayGroups.some((g) => g.dayKey === selectedDayKey)
      ? selectedDayKey
      : pickInitialFullScheduleDayKey(dayGroups);

  const activeDayGroup =
    dayGroups.find((g) => g.dayKey === activeDayKey) ?? dayGroups[0] ?? null;

  if (activities.length === 0) {
    return (
      <p className="text-muted-foreground">
        No hay programa disponible para esta competencia. Cuando la WCA publique
        el WCIF con horarios, aparecerá aquí.
      </p>
    );
  }

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h2 className="text-lg font-semibold">Programa</h2>
        {dayGroups.length > 1 ? (
          <div
            role="tablist"
            aria-label="Días del programa"
            className="flex flex-wrap gap-1 rounded-lg border p-1"
          >
            {dayGroups.map((group) => {
              const selected = group.dayKey === activeDayKey;
              return (
                <button
                  key={group.dayKey}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => setSelectedDayKey(group.dayKey)}
                  className={cn(
                    "rounded-md px-3 py-1.5 text-sm font-medium transition-colors",
                    selected
                      ? "bg-brand text-white"
                      : "text-muted-foreground hover:bg-accent hover:text-foreground",
                  )}
                >
                  {formatDayTabLabel(group.dayKey)}
                </button>
              );
            })}
          </div>
        ) : null}
      </div>

      {activeDayGroup ? (
        <div className="space-y-3">
          <h3 className="text-sm font-medium capitalize text-muted-foreground">
            {formatScheduleDayHeading(activeDayGroup.dayKey)}
          </h3>
          <ul className="divide-y rounded-xl border">
            {activeDayGroup.activities.map((activity) => (
              <ScheduleRow
                key={activity.key}
                competitionId={competitionId}
                activity={activity}
              />
            ))}
          </ul>
        </div>
      ) : null}
    </section>
  );
}

function ScheduleRow({
  competitionId,
  activity,
}: {
  competitionId: string;
  activity: LiveScheduleActivity;
}) {
  const timeRange = formatScheduleTimeRange(
    activity.startTime,
    activity.endTime,
    activity.timeZone,
  );
  const eventId = activity.roundId ? liveRoundEventId(activity.roundId) : null;
  const rooms =
    activity.roomNames.length > 0 ? activity.roomNames.join(", ") : null;

  const content = (
    <>
      <div className="w-28 shrink-0 text-sm tabular-nums text-muted-foreground">
        {timeRange || "—"}
      </div>
      {eventId ? (
        <span
          className={`cubing-icon event-${eventId} text-xl shrink-0`}
          aria-hidden
        />
      ) : (
        <span className="size-5 shrink-0" aria-hidden />
      )}
      <div className="min-w-0 grow space-y-0.5">
        <p className="font-medium leading-snug">{activity.name}</p>
        {rooms ? (
          <p className="text-xs text-muted-foreground">{rooms}</p>
        ) : null}
      </div>
    </>
  );

  if (activity.roundId) {
    return (
      <li>
        <Link
          href={`/live/${competitionId}/rounds/${encodeURIComponent(activity.roundId)}`}
          prefetch={false}
          className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-accent/40"
        >
          {content}
        </Link>
      </li>
    );
  }

  return (
    <li className="flex items-center gap-3 px-4 py-3 text-muted-foreground">
      {content}
    </li>
  );
}

function formatDayTabLabel(dayKey: string): string {
  const date = new Date(`${dayKey}T12:00:00.000Z`);
  try {
    return new Intl.DateTimeFormat("es-MX", {
      day: "numeric",
      month: "numeric",
      year: "numeric",
      timeZone: "UTC",
    }).format(date);
  } catch {
    return dayKey;
  }
}
