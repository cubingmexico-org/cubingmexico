"use client";

import { useCallback, useMemo, useState } from "react";
import Link from "next/link";
import { ExternalLink } from "lucide-react";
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
  formatScheduleTimeRange,
  groupRoundsByScheduleDay,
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
  const openIds = useMemo(
    () => new Set(openRounds.map((r) => r.id)),
    [openRounds],
  );

  const otherScheduledRounds = useMemo(
    () =>
      sortRoundsBySchedule(
        datedGroups.flatMap((g) => g.rounds).filter((r) => !openIds.has(r.id)),
      ),
    [datedGroups, openIds],
  );

  const otherUnscheduledRounds = useMemo(
    () => (unscheduledGroup?.rounds ?? []).filter((r) => !openIds.has(r.id)),
    [unscheduledGroup, openIds],
  );

  return (
    <div className="space-y-6">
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

          {otherScheduledRounds.length > 0 ? (
            <RoundSection
              title={openRounds.length > 0 ? "Otras rondas" : "Rondas"}
              competitionId={competitionId}
              rounds={otherScheduledRounds}
              nowMs={nowMs}
            />
          ) : null}

          {otherUnscheduledRounds.length > 0 ? (
            <RoundSection
              title={
                otherScheduledRounds.length > 0 || openRounds.length > 0
                  ? "Sin horario en el programa"
                  : "Todas las rondas"
              }
              competitionId={competitionId}
              rounds={otherUnscheduledRounds}
              nowMs={nowMs}
            />
          ) : null}
        </div>
      )}
    </div>
  );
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
