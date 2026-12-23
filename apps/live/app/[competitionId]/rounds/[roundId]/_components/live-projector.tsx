"use client";

import { useEffect, useMemo, useState } from "react";
import { Pause, Play, X } from "lucide-react";
import { Button } from "@workspace/ui/components/button";
import { Skeleton } from "@workspace/ui/components/skeleton";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@workspace/ui/components/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@workspace/ui/components/table";
import { RecordValue } from "@workspace/shared/components/record-badges";
import {
  forecastFromLiveAttempts,
  type FormatKind,
} from "@workspace/shared/possible-average";
import {
  formatLiveResultValue,
  isLiveFinalRound,
  isLiveRoundInProgress,
  liveAdvancementSummary,
  livePlaceHighlight,
  liveRoundEventId,
  liveRoundHasPendingPlaces,
  liveRoundLabel,
  liveRoundNumberLabel,
  liveRoundSpectatorLabel,
  isLiveRoundCompleteForUi,
} from "@/lib/format";
import {
  formatScheduleDayHeading,
  formatScheduleTimeRange,
  groupRoundsByScheduleDay,
  type ScheduledLiveRound,
} from "@/lib/schedule";
import { formatLiveResultPlace } from "@workspace/shared/result-format";
import { cn } from "@workspace/ui/lib/utils";
import type { CombinedDualRow } from "@/lib/dual-rounds";
import type {
  EnrichedLiveCompetitor,
  EnrichedLiveResult,
  LiveRoundSummary,
} from "@/lib/types";
import {
  LiveAdvancementNote,
  livePlaceCellClassName,
} from "../../../../_components/live-place-cell";
import { LiveRegion } from "../../../../_components/live-region";
import {
  collectPodiumEntries,
  LiveProjectorPodiumSlide,
} from "./live-projector-podium-slide";
import { LiveResultValue } from "@/app/_components/live-result-value";

function resultHasAttempts(result: EnrichedLiveResult): boolean {
  return result.attempts.some((a) => a.value !== 0) || result.best > 0;
}

const ROW_HEIGHT_PX = 52;
const CHROME_HEIGHT_PX = 148;
const SHOWING_MS = 800;
const SHOWN_MS = 8_000;
const HIDING_MS = 600;

type Phase = "showing" | "shown" | "hiding";

type ProjectorSlide = { kind: "podium" } | { kind: "results"; start: number };

function rowsPerPage(): number {
  if (typeof window === "undefined") return 12;
  return Math.max(
    1,
    Math.floor((window.innerHeight - CHROME_HEIGHT_PX) / ROW_HEIGHT_PX),
  );
}

export function LiveProjector({
  title,
  competitionName,
  roundId,
  rounds,
  eventId,
  attemptCount,
  timeLimit,
  cutoff,
  results,
  combinedRows = null,
  competitorsById,
  loading,
  isFinished: isFinishedProp,
  combinedMode = false,
  forecastFormat = null,
  onRoundChange,
  onClose,
}: {
  title: string;
  competitionName: string;
  roundId: string;
  rounds: ScheduledLiveRound[];
  eventId: string;
  attemptCount: number;
  timeLimit: LiveRoundSummary["timeLimit"];
  cutoff: LiveRoundSummary["cutoff"];
  results: EnrichedLiveResult[];
  /** When set, results table uses WCA Live–style stacked dual rows. */
  combinedRows?: CombinedDualRow[] | null;
  competitorsById: Map<number, EnrichedLiveCompetitor>;
  loading: boolean;
  isFinished?: boolean;
  combinedMode?: boolean;
  forecastFormat?: FormatKind | null;
  onRoundChange: (roundId: string) => void;
  onClose: () => void;
}) {
  const nonempty = useMemo(() => results.filter(resultHasAttempts), [results]);

  const nonemptyCombinedRows = useMemo(() => {
    if (!combinedMode || !combinedRows?.length) return null;
    return combinedRows.filter((row) => resultHasAttempts(row.result));
  }, [combinedMode, combinedRows]);

  const [paused, setPaused] = useState(false);
  const [phase, setPhase] = useState<Phase>("showing");
  const [slideIndex, setSlideIndex] = useState(0);
  const [pageSize, setPageSize] = useState(12);

  const roundIds = useMemo(() => rounds.map((round) => round.id), [rounds]);
  const isFinal = isLiveFinalRound(roundId, roundIds);
  const hasPendingPlaces = liveRoundHasPendingPlaces(results);
  const roundCounts = useMemo(() => {
    const summary = rounds.find((round) => round.id === roundId);
    return {
      state: summary?.state ?? "open",
      total_competitors: summary?.total_competitors ?? null,
      completed_competitors: summary?.completed_competitors ?? null,
    };
  }, [rounds, roundId]);
  const isFinished =
    isFinishedProp ?? isLiveRoundCompleteForUi(roundCounts, results);
  const showPodium =
    isFinal && isFinished && !hasPendingPlaces && nonempty.length > 0;

  const podiumEntries = useMemo(
    () =>
      showPodium
        ? collectPodiumEntries(nonempty, competitorsById, {
            preferGlobalPlace: combinedMode,
          })
        : [],
    [showPodium, nonempty, competitorsById, combinedMode],
  );

  const resultsSlideCount = nonemptyCombinedRows?.length ?? nonempty.length;

  const slides = useMemo((): ProjectorSlide[] => {
    const list: ProjectorSlide[] = [];
    if (podiumEntries.length > 0) {
      list.push({ kind: "podium" });
    }
    if (resultsSlideCount === 0) {
      return list;
    }
    for (let start = 0; start < resultsSlideCount; start += pageSize) {
      list.push({ kind: "results", start });
    }
    return list;
  }, [podiumEntries.length, resultsSlideCount, pageSize]);

  const slideCount = slides.length;
  const safeSlideIndex =
    slideCount === 0 ? 0 : Math.min(slideIndex, slideCount - 1);
  const currentSlide = slides[safeSlideIndex] ?? null;

  useEffect(() => {
    const update = () => setPageSize(rowsPerPage());
    update();
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
      if (event.key === " ") {
        event.preventDefault();
        setPaused((p) => !p);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  useEffect(() => {
    setSlideIndex(0);
    setPhase("showing");
  }, [roundId, combinedMode, forecastFormat]);

  useEffect(() => {
    if (slideIndex >= slideCount && slideCount > 0) {
      setSlideIndex(0);
    }
  }, [slideIndex, slideCount]);

  const selectRoundGroups = useMemo(() => {
    const list: ScheduledLiveRound[] =
      rounds.length > 0
        ? rounds
        : [{ id: roundId, format: "a", state: "open", schedule: null }];
    return groupRoundsByScheduleDay(list);
  }, [rounds, roundId]);

  useEffect(() => {
    if (paused) return;

    if (phase === "showing") {
      const t = setTimeout(() => setPhase("shown"), SHOWING_MS);
      return () => clearTimeout(t);
    }

    if (phase === "shown") {
      if (slideCount <= 1) return;
      const t = setTimeout(() => setPhase("hiding"), SHOWN_MS);
      return () => clearTimeout(t);
    }

    if (phase === "hiding") {
      const t = setTimeout(() => {
        setSlideIndex((prev) => {
          if (slideCount <= 0) return 0;
          return (prev + 1) % slideCount;
        });
        setPhase("showing");
      }, HIDING_MS);
      return () => clearTimeout(t);
    }
  }, [phase, paused, slideCount]);

  const pageResults =
    currentSlide?.kind === "results" && !nonemptyCombinedRows
      ? nonempty.slice(currentSlide.start, currentSlide.start + pageSize)
      : [];
  const pageCombined =
    currentSlide?.kind === "results" && nonemptyCombinedRows
      ? nonemptyCombinedRows.slice(
          currentSlide.start,
          currentSlide.start + pageSize,
        )
      : [];
  const opacity = phase === "hiding" ? 0 : phase === "showing" ? 0.35 : 1;
  const advancement = liveAdvancementSummary(nonempty);
  const showForecast = Boolean(forecastFormat) && !combinedMode;

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-zinc-950 text-zinc-50">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-zinc-800 px-6 py-4">
        <div className="min-w-0 space-y-2">
          <p className="text-sm text-zinc-400 truncate">{competitionName}</p>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-bold tracking-tight flex items-center gap-3">
              <span
                className={`cubing-icon event-${eventId} text-2xl`}
                aria-hidden
              />
              <span className="sr-only">{title}</span>
            </h1>
            <Select value={roundId} onValueChange={onRoundChange}>
              <SelectTrigger
                size="sm"
                aria-label="Evento y ronda"
                className="min-w-56 max-w-[min(100vw-2rem,28rem)] border-zinc-700 bg-zinc-900 text-zinc-100 hover:bg-zinc-800 [&_svg]:text-zinc-400"
              >
                <SelectValue placeholder="Elegir ronda" />
              </SelectTrigger>
              <SelectContent className="z-60 max-h-80 border-zinc-700 bg-zinc-900 text-zinc-100">
                {selectRoundGroups.map((group) => {
                  const groupKey = group.dayKey ?? "unscheduled";
                  const heading =
                    group.dayKey != null
                      ? formatScheduleDayHeading(group.dayKey)
                      : "Sin horario";
                  return (
                    <SelectGroup key={groupKey}>
                      <SelectLabel className="capitalize text-zinc-400">
                        {heading}
                      </SelectLabel>
                      {group.rounds.map((round) => {
                        const roundEventId = liveRoundEventId(round.id);
                        const label = liveRoundLabel(round.id);
                        const timeRange =
                          round.schedule != null
                            ? formatScheduleTimeRange(
                                round.schedule.startTime,
                                round.schedule.endTime,
                                round.schedule.timeZone,
                              )
                            : null;
                        const inProgress = isLiveRoundInProgress(round);
                        const isCurrent = round.id === roundId;
                        const status = liveRoundSpectatorLabel(round);
                        // Mute rounds that have not started yet.
                        const muted =
                          (status === "Abierta" || status === "Pendiente") &&
                          !isCurrent;
                        return (
                          <SelectItem
                            key={round.id}
                            value={round.id}
                            textValue={label}
                            className={cn(
                              "focus:bg-zinc-800 focus:text-zinc-50",
                              isCurrent &&
                                "bg-zinc-800 text-zinc-50 data-[highlighted]:bg-zinc-800",
                              muted && "text-zinc-500",
                              inProgress && "text-zinc-50",
                            )}
                          >
                            <span
                              className={cn(
                                "inline-flex items-center gap-2",
                                muted && "opacity-60",
                              )}
                            >
                              <span
                                className={`cubing-icon event-${roundEventId}`}
                                aria-hidden
                              />
                              <span
                                className={cn(
                                  inProgress || isCurrent
                                    ? "font-medium text-zinc-50"
                                    : undefined,
                                )}
                              >
                                {label}
                              </span>
                              {timeRange ? (
                                <span className="text-zinc-500">
                                  · {timeRange}
                                </span>
                              ) : null}
                              <span
                                className={cn(
                                  "text-zinc-500",
                                  inProgress && "font-medium text-red-400",
                                  isCurrent &&
                                    !inProgress &&
                                    "font-medium text-zinc-300",
                                )}
                              >
                                · {status}
                                {isCurrent ? " · viendo" : null}
                              </span>
                            </span>
                          </SelectItem>
                        );
                      })}
                    </SelectGroup>
                  );
                })}
              </SelectContent>
            </Select>
          </div>
          {cutoff ||
          timeLimit ||
          advancement ||
          combinedMode ||
          showForecast ? (
            <p className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-zinc-400">
              {combinedMode ? <span>Resultados combinados</span> : null}
              {showForecast ? <span>Vista de pronóstico</span> : null}
              {cutoff ? (
                <span>
                  Corte:{" "}
                  {formatLiveResultValue(eventId, cutoff.resultValue, "single")}{" "}
                  ({cutoff.numberOfAttempts} int.)
                </span>
              ) : null}
              {timeLimit ? (
                <span>
                  Límite:{" "}
                  {formatLiveResultValue(
                    eventId,
                    timeLimit.centiseconds,
                    "single",
                  )}
                </span>
              ) : null}
              {advancement && !advancement.provisional && !isFinal ? (
                <LiveAdvancementNote count={advancement.count} />
              ) : null}
            </p>
          ) : null}
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="border-zinc-700 bg-zinc-900 text-zinc-100 hover:bg-zinc-800"
            onClick={() => setPaused((p) => !p)}
          >
            {paused ? <Play /> : <Pause />}
            {paused ? "Reanudar" : "Pausar"}
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="border-zinc-700 bg-zinc-900 text-zinc-100 hover:bg-zinc-800"
            onClick={onClose}
          >
            <X />
            Cerrar
          </Button>
        </div>
      </header>

      <div
        className="relative flex-1 overflow-hidden px-4 py-2 transition-opacity duration-500"
        style={{ opacity: loading ? 0.4 : opacity }}
      >
        {currentSlide?.kind === "podium" ? (
          <LiveProjectorPodiumSlide eventId={eventId} entries={podiumEntries} />
        ) : (
          <Table className="border-collapse text-lg">
            <TableHeader className="[&_tr]:border-zinc-800">
              <TableRow className="border-b border-zinc-800 text-left text-zinc-400 hover:bg-transparent">
                <TableHead className="h-auto w-16 px-3 py-3 text-center text-zinc-400">
                  #
                </TableHead>
                <TableHead className="h-auto px-3 py-3 text-zinc-400">
                  Competidor
                </TableHead>
                <TableHead className="h-auto px-3 py-3 text-zinc-400">
                  Región
                </TableHead>
                {nonemptyCombinedRows ? (
                  <TableHead className="h-auto px-3 py-3 text-zinc-400">
                    Ronda
                  </TableHead>
                ) : null}
                {Array.from({ length: attemptCount }, (_, i) => (
                  <TableHead
                    key={i}
                    className="h-auto px-3 py-3 text-right text-zinc-400 tabular-nums"
                  >
                    {i + 1}
                  </TableHead>
                ))}
                <TableHead className="h-auto px-3 py-3 text-right text-zinc-400">
                  Avg
                </TableHead>
                <TableHead className="h-auto px-3 py-3 text-right text-zinc-400">
                  Single
                </TableHead>
                {showForecast ? (
                  <>
                    <TableHead className="h-auto px-3 py-3 text-right text-zinc-400">
                      BPA
                    </TableHead>
                    <TableHead className="h-auto px-3 py-3 text-right text-zinc-400">
                      WPA
                    </TableHead>
                  </>
                ) : null}
              </TableRow>
            </TableHeader>
            <TableBody>
              {nonemptyCombinedRows
                ? pageCombined.map((row, index) => {
                    const competitor = competitorsById.get(row.registrationId);
                    const showIdentity =
                      pageCombined.findIndex(
                        (r) => r.registrationId === row.registrationId,
                      ) === index;
                    const name =
                      competitor?.name ?? `Registrant ${row.registrationId}`;
                    const placeLabel =
                      row.place == null
                        ? "—"
                        : formatLiveResultPlace(row.place, row.place);
                    const { advancement, medal } = livePlaceHighlight(
                      row.result,
                      row.place,
                      { isFinal, hasPendingPlaces, isFinished },
                    );
                    const attemptsByNumber = new Map(
                      row.result.attempts.map((a) => [
                        a.attempt_number,
                        a.value,
                      ]),
                    );

                    return (
                      <TableRow
                        key={`${row.result.result_id}-${row.result.round_wcif_id}`}
                        className="border-b border-zinc-900 hover:bg-transparent"
                        style={{ height: ROW_HEIGHT_PX }}
                      >
                        <TableCell
                          className={
                            showIdentity
                              ? livePlaceCellClassName({
                                  advancement,
                                  medal,
                                  className: "px-3 font-semibold",
                                })
                              : "px-3"
                          }
                        >
                          {showIdentity ? placeLabel : null}
                        </TableCell>
                        <TableCell className="px-3 font-medium">
                          {showIdentity ? name : null}
                        </TableCell>
                        <TableCell className="px-3">
                          {showIdentity ? (
                            <LiveRegion
                              countryIso2={competitor?.country_iso2}
                              stateId={competitor?.stateId}
                              stateName={competitor?.stateName}
                              size={18}
                              nameClassName="text-base text-zinc-300"
                            />
                          ) : null}
                        </TableCell>
                        <TableCell className="px-3 text-zinc-400 whitespace-nowrap">
                          {liveRoundNumberLabel(row.result.round_wcif_id)}
                        </TableCell>
                        {Array.from({ length: attemptCount }, (_, i) => {
                          const value = attemptsByNumber.get(i + 1);
                          return (
                            <TableCell
                              key={i}
                              className="px-3 text-right tabular-nums"
                            >
                              {value == null ? (
                                "—"
                              ) : (
                                <LiveResultValue
                                  eventId={eventId}
                                  value={value}
                                  type="single"
                                />
                              )}
                            </TableCell>
                          );
                        })}
                        <TableCell className="whitespace-nowrap px-3 text-right">
                          <RecordValue
                            regional={row.result.average_record_tag}
                            state={row.result.stateAverageRecord}
                            female={row.result.femaleAverageRecord}
                          >
                            <LiveResultValue
                              eventId={eventId}
                              value={row.result.average}
                              type="average"
                            />
                          </RecordValue>
                        </TableCell>
                        <TableCell className="whitespace-nowrap px-3 text-right">
                          <RecordValue
                            regional={row.result.single_record_tag}
                            state={row.result.stateSingleRecord}
                            female={row.result.femaleSingleRecord}
                          >
                            <LiveResultValue
                              eventId={eventId}
                              value={row.result.best}
                              type="single"
                            />
                          </RecordValue>
                        </TableCell>
                      </TableRow>
                    );
                  })
                : pageResults.map((result) => {
                    const competitor = competitorsById.get(
                      result.registration_id,
                    );
                    const attemptsByNumber = new Map(
                      result.attempts.map((a) => [a.attempt_number, a.value]),
                    );
                    const placeLabel = formatLiveResultPlace(
                      result.local_pos,
                      result.global_pos,
                    );
                    const name =
                      competitor?.name ??
                      `Registrant ${result.registration_id}`;
                    const place = result.local_pos ?? result.global_pos;
                    const { advancement, medal } = livePlaceHighlight(
                      result,
                      place,
                      { isFinal, hasPendingPlaces, isFinished },
                    );
                    const forecast =
                      forecastFormat != null
                        ? forecastFromLiveAttempts(
                            result.attempts,
                            forecastFormat,
                          )
                        : null;

                    return (
                      <TableRow
                        key={result.result_id}
                        className="border-b border-zinc-900 hover:bg-transparent"
                        style={{ height: ROW_HEIGHT_PX }}
                      >
                        <TableCell
                          className={livePlaceCellClassName({
                            advancement,
                            medal,
                            className: "px-3 font-semibold",
                          })}
                        >
                          {placeLabel}
                        </TableCell>
                        <TableCell className="px-3 font-medium">
                          {name}
                        </TableCell>
                        <TableCell className="px-3">
                          <LiveRegion
                            countryIso2={competitor?.country_iso2}
                            stateId={competitor?.stateId}
                            stateName={competitor?.stateName}
                            size={18}
                            nameClassName="text-base text-zinc-300"
                          />
                        </TableCell>
                        {Array.from({ length: attemptCount }, (_, i) => {
                          const value = attemptsByNumber.get(i + 1);
                          return (
                            <TableCell
                              key={i}
                              className="px-3 text-right tabular-nums"
                            >
                              {value == null ? (
                                "—"
                              ) : (
                                <LiveResultValue
                                  eventId={eventId}
                                  value={value}
                                  type="single"
                                />
                              )}
                            </TableCell>
                          );
                        })}
                        <TableCell className="whitespace-nowrap px-3 text-right">
                          <RecordValue
                            regional={result.average_record_tag}
                            state={result.stateAverageRecord}
                            female={result.femaleAverageRecord}
                          >
                            <LiveResultValue
                              eventId={eventId}
                              value={result.average}
                              type="average"
                            />
                          </RecordValue>
                        </TableCell>
                        <TableCell className="whitespace-nowrap px-3 text-right">
                          <RecordValue
                            regional={result.single_record_tag}
                            state={result.stateSingleRecord}
                            female={result.femaleSingleRecord}
                          >
                            <LiveResultValue
                              eventId={eventId}
                              value={result.best}
                              type="single"
                            />
                          </RecordValue>
                        </TableCell>
                        {forecast ? (
                          <>
                            <TableCell className="whitespace-nowrap px-3 text-right">
                              <LiveResultValue
                                eventId={eventId}
                                value={forecast.bpa}
                                type="average"
                                muted
                              />
                            </TableCell>
                            <TableCell className="whitespace-nowrap px-3 text-right">
                              <LiveResultValue
                                eventId={eventId}
                                value={forecast.wpa}
                                type="average"
                                muted
                              />
                            </TableCell>
                          </>
                        ) : null}
                      </TableRow>
                    );
                  })}
            </TableBody>
          </Table>
        )}
        {!loading && resultsSlideCount === 0 ? (
          <p className="p-8 text-center text-zinc-400">
            Aún no hay resultados para proyectar en esta ronda.
          </p>
        ) : null}
        {loading ? (
          <div className="absolute inset-0 space-y-3 bg-zinc-950/90 p-6">
            <Skeleton className="h-8 w-full bg-zinc-800" />
            {Array.from({ length: 8 }, (_, idx) => (
              <div key={idx} className="flex items-center gap-4">
                <Skeleton className="h-7 w-12 bg-zinc-800" />
                <Skeleton className="h-7 flex-1 bg-zinc-800" />
                <Skeleton className="h-7 w-24 bg-zinc-800" />
                <Skeleton className="h-7 w-24 bg-zinc-800" />
              </div>
            ))}
          </div>
        ) : null}
      </div>
    </div>
  );
}
