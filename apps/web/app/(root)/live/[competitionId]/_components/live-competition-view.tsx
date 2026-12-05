"use client";

import { useCallback, useMemo, useState } from "react";
import Link from "next/link";
import { ExternalLink, Radio } from "lucide-react";
import ReactMarkdown from "react-markdown";
import { Badge } from "@workspace/ui/components/badge";
import { buttonVariants } from "@workspace/ui/components/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@workspace/ui/components/card";
import { cn } from "@workspace/ui/lib/utils";
import {
  isLiveRoundInProgress,
  liveRoundCompletedCount,
  liveRoundEventId,
  liveRoundLabel,
  liveRoundSpectatorLabel,
} from "@/lib/live/format";
import {
  formatScheduleDayHeading,
  formatScheduleTimeRange,
  groupRoundsByScheduleDay,
  pickInitialScheduleDayKey,
  sortRoundsBySchedule,
  type ScheduledLiveRound,
} from "@/lib/live/schedule";
import type { LiveCompetitionMeta } from "@/lib/live/types";
import { useVisiblePoll } from "../../_components/use-visible-poll";

type LiveRoundsPayload = {
  competition: LiveCompetitionMeta;
  rounds: ScheduledLiveRound[];
  officialLiveUrl: string;
};

export function LiveCompetitionView({
  competitionId,
  initial,
}: {
  competitionId: string;
  initial: LiveRoundsPayload;
}) {
  const [data, setData] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const dayGroups = useMemo(
    () => groupRoundsByScheduleDay(data.rounds),
    [data.rounds],
  );
  const datedGroups = useMemo(
    () => dayGroups.filter((g) => g.dayKey != null),
    [dayGroups],
  );
  const unscheduledGroup = useMemo(
    () => dayGroups.find((g) => g.dayKey == null) ?? null,
    [dayGroups],
  );

  const [selectedDayKey, setSelectedDayKey] = useState<string | null>(() =>
    pickInitialScheduleDayKey(dayGroups),
  );

  const activeDayKey =
    selectedDayKey && datedGroups.some((g) => g.dayKey === selectedDayKey)
      ? selectedDayKey
      : pickInitialScheduleDayKey(dayGroups);

  const activeDayGroup =
    datedGroups.find((g) => g.dayKey === activeDayKey) ??
    datedGroups[0] ??
    null;

  const poll = useCallback(async () => {
    try {
      const response = await fetch(
        `/api/live/${encodeURIComponent(competitionId)}/rounds`,
      );
      if (!response.ok) {
        setError("No se pudieron actualizar las rondas.");
        return;
      }
      const json = (await response.json()) as {
        success: boolean;
        data?: LiveRoundsPayload;
      };
      if (json.success && json.data) {
        setData(json.data);
        setNowMs(Date.now());
        setError(null);
      }
    } catch {
      setError("No se pudieron actualizar las rondas.");
    }
  }, [competitionId]);

  useVisiblePoll(poll);

  const openRounds = sortRoundsBySchedule(
    data.rounds.filter(isLiveRoundInProgress),
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <p className="text-sm text-muted-foreground flex items-center gap-1.5">
            <Radio className="size-3.5 text-red-500 animate-pulse" />
            Actualización automática
          </p>
          <h1 className="text-3xl font-bold tracking-tight">
            {data.competition.name}
          </h1>
          {(data.competition.venue || data.competition.city) && (
            <p className="text-muted-foreground">
              {data.competition.venue ? (
                <ReactMarkdown
                  components={{
                    a: ({ children, href }) => (
                      <Link
                        className="hover:underline"
                        href={href ?? ""}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        {children}
                      </Link>
                    ),
                    p: ({ children }) => <>{children}</>,
                  }}
                >
                  {data.competition.venue}
                </ReactMarkdown>
              ) : null}
              {data.competition.venue && data.competition.city ? " · " : null}
              {data.competition.city}
            </p>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/live"
            prefetch={false}
            className={cn(buttonVariants({ variant: "outline" }))}
          >
            Todas en vivo
          </Link>
          <Link
            href={data.officialLiveUrl}
            target="_blank"
            rel="noopener noreferrer"
            className={cn(buttonVariants({ variant: "outline" }))}
          >
            <ExternalLink />
            Fuente oficial WCA
          </Link>
        </div>
      </div>

      {error ? (
        <p className="text-sm text-amber-700 dark:text-amber-400">{error}</p>
      ) : null}

      {data.rounds.length === 0 ? (
        <Card>
          <CardHeader>
            <CardTitle>Sin resultados en vivo todavía</CardTitle>
            <CardDescription>
              Esta competencia aún no tiene rondas en el sistema de resultados
              en vivo de la WCA, o usa otro software de captura. Revisa la
              fuente oficial.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Link
              href={data.officialLiveUrl}
              target="_blank"
              rel="noopener noreferrer"
              className={cn(buttonVariants())}
            >
              <ExternalLink />
              Abrir en WCA
            </Link>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-8">
          {openRounds.length > 0 ? (
            <RoundSection
              title="Rondas en curso"
              competitionId={competitionId}
              rounds={openRounds}
              nowMs={nowMs}
            />
          ) : null}

          {datedGroups.length > 0 ? (
            <section className="space-y-4">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <h2 className="text-lg font-semibold">Programa</h2>
                {datedGroups.length > 1 ? (
                  <div
                    role="tablist"
                    aria-label="Días del programa"
                    className="flex flex-wrap gap-1 rounded-lg border p-1"
                  >
                    {datedGroups.map((group) => {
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
                          {formatDayTabLabel(group.dayKey!)}
                        </button>
                      );
                    })}
                  </div>
                ) : null}
              </div>

              {activeDayGroup ? (
                <div className="space-y-3">
                  <h3 className="text-sm font-medium capitalize text-muted-foreground">
                    {formatScheduleDayHeading(activeDayGroup.dayKey!)}
                  </h3>
                  <RoundGrid
                    competitionId={competitionId}
                    rounds={activeDayGroup.rounds}
                    nowMs={nowMs}
                  />
                </div>
              ) : null}
            </section>
          ) : null}

          {unscheduledGroup && unscheduledGroup.rounds.length > 0 ? (
            <RoundSection
              title={
                datedGroups.length > 0
                  ? "Sin horario en el programa"
                  : openRounds.length > 0
                    ? "Otras rondas"
                    : "Todas las rondas"
              }
              competitionId={competitionId}
              rounds={unscheduledGroup.rounds}
              nowMs={nowMs}
            />
          ) : null}
        </div>
      )}
    </div>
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

function RoundSection({
  title,
  competitionId,
  rounds,
  nowMs,
}: {
  title: string;
  competitionId: string;
  rounds: ScheduledLiveRound[];
  nowMs: number;
}) {
  return (
    <section className="space-y-3">
      <h2 className="text-lg font-semibold">{title}</h2>
      <RoundGrid competitionId={competitionId} rounds={rounds} nowMs={nowMs} />
    </section>
  );
}

function RoundGrid({
  competitionId,
  rounds,
  nowMs,
}: {
  competitionId: string;
  rounds: ScheduledLiveRound[];
  nowMs: number;
}) {
  return (
    <ul className="grid gap-3 sm:grid-cols-2">
      {rounds.map((round) => {
        const eventId = liveRoundEventId(round.id);
        const completed = liveRoundCompletedCount(round);
        const total = round.total_competitors ?? 0;
        const schedule = round.schedule;
        const timeRange =
          schedule != null
            ? formatScheduleTimeRange(
                schedule.startTime,
                schedule.endTime,
                schedule.timeZone,
              )
            : null;
        const inProgress = isLiveRoundInProgress(round);
        const isFuture =
          schedule != null && new Date(schedule.startTime).getTime() > nowMs;

        return (
          <li key={round.id}>
            <Link
              href={`/live/${competitionId}/rounds/${encodeURIComponent(round.id)}`}
              prefetch={false}
              className={cn(
                "flex items-center gap-3 rounded-xl border p-4 transition-colors hover:bg-accent/40",
                isFuture && !inProgress && "opacity-70",
              )}
            >
              <span
                className={`cubing-icon event-${eventId} text-2xl shrink-0`}
                aria-hidden
              />
              <div className="min-w-0 grow space-y-1">
                <p className="font-medium leading-snug">
                  {liveRoundLabel(round.id)}
                </p>
                <p className="text-xs text-muted-foreground">
                  {timeRange
                    ? timeRange
                    : total > 0
                      ? `${completed}/${total} resultados`
                      : null}
                  {timeRange && total > 0
                    ? ` · ${completed}/${total} resultados`
                    : null}
                </p>
              </div>
              <Badge variant={inProgress ? "default" : "secondary"}>
                {liveRoundSpectatorLabel(round)}
              </Badge>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
