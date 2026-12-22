"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { GalleryVertical } from "lucide-react";
import { Badge } from "@workspace/ui/components/badge";
import { Button } from "@workspace/ui/components/button";
import { Label } from "@workspace/ui/components/label";
import { Switch } from "@workspace/ui/components/switch";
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
  formatKindFromRoundFormat,
} from "@workspace/shared/possible-average";
import {
  buildCombinedDualRows,
  mergeDualRoundResults,
  resolveLinkedRoundId,
  type CombinedDualRow,
} from "@/lib/dual-rounds";
import {
  formatLiveResultValue,
  isLiveFinalRound,
  isLiveRoundCompleteForUi,
  isLiveRoundInProgress,
  liveAdvancementSummary,
  livePlaceHighlight,
  liveRoundEventId,
  liveRoundHasPendingPlaces,
  liveRoundLabel,
  liveRoundNumberLabel,
  liveRoundSpectatorLabel,
} from "@/lib/format";
import { formatLiveResultPlace } from "@workspace/shared/result-format";
import type { ScheduledLiveRound } from "@/lib/schedule";
import type {
  EnrichedLiveCompetitor,
  EnrichedLiveResult,
  EnrichedLiveRoundDetails,
} from "@/lib/types";
import {
  LiveAdvancementNote,
  livePlaceCellClassName,
} from "../../../../_components/live-place-cell";
import { LiveRegion } from "../../../../_components/live-region";
import { useVisiblePoll } from "../../../../_components/use-visible-poll";
import { LiveShareButton } from "../../../../_components/share/live-share-button";
import { buildRoundShareCard } from "../../../../_components/share/live-share-data";
import { LiveProjector } from "./live-projector";
import { LiveResultValue } from "@/app/_components/live-result-value";
import { liveCompetitorHref } from "@/lib/competitor-person-id";

type LiveRoundPayload = EnrichedLiveRoundDetails & {
  officialLiveUrl: string;
};

export function LiveResultsView({
  competitionId,
  roundId: initialRoundId,
  initial,
}: {
  competitionId: string;
  roundId: string;
  initial: LiveRoundPayload;
}) {
  const [activeRoundId, setActiveRoundId] = useState(initialRoundId);
  const [data, setData] = useState(initial);
  const [siblingData, setSiblingData] = useState<LiveRoundPayload | null>(null);
  const [rounds, setRounds] = useState<ScheduledLiveRound[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [projectorOpen, setProjectorOpen] = useState(false);
  const [roundLoading, setRoundLoading] = useState(false);
  const [combinedMode, setCombinedMode] = useState(false);
  const [forecastMode, setForecastMode] = useState(false);

  // Sync when the route param changes (e.g. browser back/forward into this page).
  useEffect(() => {
    setActiveRoundId(initialRoundId);
    setData(initial);
    setSiblingData(null);
    setCombinedMode(false);
    setForecastMode(false);
  }, [initialRoundId, initial]);

  const roundIds = useMemo(() => rounds.map((round) => round.id), [rounds]);

  const linkedRoundId = useMemo(() => {
    const current = rounds.find((round) => round.id === activeRoundId);
    return resolveLinkedRoundId({
      roundId: activeRoundId,
      wcifLinkedRoundId: current?.linkedRoundIds?.[0] ?? null,
      allRoundIds: roundIds,
      results: data.results,
    });
  }, [rounds, activeRoundId, roundIds, data.results]);

  const forecastFormat = formatKindFromRoundFormat(data.format);

  const fetchRound = useCallback(
    async (roundId: string, { silent }: { silent?: boolean } = {}) => {
      if (!silent) setRoundLoading(true);
      try {
        const response = await fetch(
          `/api/live/${encodeURIComponent(competitionId)}/rounds/${encodeURIComponent(roundId)}`,
        );
        if (!response.ok) {
          setError("No se pudieron actualizar los resultados.");
          return null;
        }
        const json = (await response.json()) as {
          success: boolean;
          data?: LiveRoundPayload;
        };
        if (json.success && json.data) {
          setError(null);
          return json.data;
        }
      } catch {
        setError("No se pudieron actualizar los resultados.");
      } finally {
        if (!silent) setRoundLoading(false);
      }
      return null;
    },
    [competitionId],
  );

  const refreshActiveAndSibling = useCallback(
    async ({ silent }: { silent?: boolean } = {}) => {
      const next = await fetchRound(activeRoundId, { silent });
      if (next) setData(next);

      if (!linkedRoundId || !combinedMode) {
        setSiblingData(null);
        return;
      }

      const sibling = await fetchRound(linkedRoundId, { silent: true });
      setSiblingData(sibling);
    },
    [fetchRound, activeRoundId, linkedRoundId, combinedMode],
  );

  const poll = useCallback(() => {
    void refreshActiveAndSibling({ silent: true });
  }, [refreshActiveAndSibling]);

  useVisiblePoll(poll);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const response = await fetch(
          `/api/live/${encodeURIComponent(competitionId)}/rounds`,
        );
        if (!response.ok) return;
        const json = (await response.json()) as {
          success: boolean;
          data?: { rounds: ScheduledLiveRound[] };
        };
        if (!cancelled && json.success && json.data) {
          setRounds(json.data.rounds);
        }
      } catch {
        // Dropdown stays empty; projector still works for the current round.
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [competitionId]);

  useEffect(() => {
    if (!combinedMode || !linkedRoundId) {
      setSiblingData(null);
      return;
    }
    let cancelled = false;
    void (async () => {
      const sibling = await fetchRound(linkedRoundId, { silent: true });
      if (!cancelled) setSiblingData(sibling);
    })();
    return () => {
      cancelled = true;
    };
  }, [combinedMode, linkedRoundId, fetchRound]);

  const selectRound = useCallback(
    (nextRoundId: string) => {
      if (nextRoundId === activeRoundId) return;
      setActiveRoundId(nextRoundId);
      setSiblingData(null);
      setCombinedMode(false);
      setForecastMode(false);
      // Keep projector mounted: avoid App Router remount from router.replace.
      window.history.replaceState(
        null,
        "",
        `/${competitionId}/rounds/${encodeURIComponent(nextRoundId)}`,
      );
      void fetchRound(nextRoundId).then((next) => {
        if (next) setData(next);
      });
    },
    [activeRoundId, competitionId, fetchRound],
  );

  const setCombined = useCallback((on: boolean) => {
    setCombinedMode(on);
    if (on) setForecastMode(false);
  }, []);

  const combinedActive = combinedMode && Boolean(siblingData);

  const combinedStacked = useMemo(() => {
    if (!combinedActive || !siblingData) return null;
    return buildCombinedDualRows({
      activeResults: data.results,
      activeCompetitors: data.competitors,
      siblingResults: siblingData.results,
      siblingCompetitors: siblingData.competitors,
      format: data.format,
    });
  }, [
    combinedActive,
    siblingData,
    data.results,
    data.competitors,
    data.format,
  ]);

  const projectorResults = useMemo(() => {
    if (combinedActive && siblingData) {
      return mergeDualRoundResults({
        activeRoundId,
        activeResults: data.results,
        activeCompetitors: data.competitors,
        siblingResults: siblingData.results,
        siblingCompetitors: siblingData.competitors,
        format: data.format,
      }).results;
    }
    return [...data.results].sort((a, b) => {
      const aPos = a.local_pos ?? a.global_pos ?? 9999;
      const bPos = b.local_pos ?? b.global_pos ?? 9999;
      return aPos - bPos;
    });
  }, [
    combinedActive,
    siblingData,
    activeRoundId,
    data.results,
    data.competitors,
    data.format,
  ]);

  const displayCompetitors = combinedStacked?.competitors ?? data.competitors;

  const competitorsById = useMemo(() => {
    const map = new Map<number, EnrichedLiveCompetitor>();
    for (const c of displayCompetitors) {
      map.set(c.id, c);
    }
    return map;
  }, [displayCompetitors]);

  const sortedResults = combinedStacked
    ? combinedStacked.rows.map((row) => row.result)
    : projectorResults;

  const attemptCount = Math.max(
    1,
    ...sortedResults.map((r) => r.attempts.length),
    data.format === "a" || data.format === "m" ? 5 : 3,
  );

  const eventId = sortedResults[0]?.event_id ?? liveRoundEventId(activeRoundId);
  const title = liveRoundLabel(activeRoundId);
  const competitionName = data.competitionName ?? competitionId;
  const isFinal = isLiveFinalRound(activeRoundId, roundIds);
  const hasPendingPlaces = liveRoundHasPendingPlaces(sortedResults);
  const roundCounts = useMemo(() => {
    const summary = rounds.find((round) => round.id === activeRoundId);
    return {
      state: data.state,
      total_competitors:
        data.total_competitors ?? summary?.total_competitors ?? null,
      completed_competitors:
        data.completed_competitors ?? summary?.completed_competitors ?? null,
    };
  }, [
    rounds,
    activeRoundId,
    data.state,
    data.total_competitors,
    data.completed_competitors,
  ]);
  const isFinished = isLiveRoundCompleteForUi(roundCounts, sortedResults);
  const advancement = liveAdvancementSummary(sortedResults);
  const showCombinedToggle = Boolean(linkedRoundId);
  const showForecastToggle =
    Boolean(forecastFormat) && !combinedMode && !isFinished;
  const showForecast = forecastMode && showForecastToggle && forecastFormat;

  useEffect(() => {
    if (isFinished && forecastMode) setForecastMode(false);
  }, [isFinished, forecastMode]);

  if (projectorOpen) {
    return (
      <LiveProjector
        key={activeRoundId}
        competitionName={competitionName}
        roundId={activeRoundId}
        rounds={rounds}
        title={title}
        eventId={eventId}
        attemptCount={attemptCount}
        timeLimit={data.timeLimit}
        cutoff={data.cutoff}
        results={projectorResults}
        combinedRows={combinedStacked?.rows ?? null}
        competitorsById={competitorsById}
        loading={roundLoading}
        isFinished={isFinished}
        combinedMode={combinedActive}
        forecastFormat={showForecast ? forecastFormat : null}
        onRoundChange={selectRound}
        onClose={() => setProjectorOpen(false)}
      />
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <h2 className="text-2xl font-bold tracking-tight flex flex-wrap items-center gap-3">
            <span
              className={`cubing-icon event-${eventId} text-2xl`}
              aria-hidden
            />
            {title}
          </h2>
          <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
            <Badge
              variant={
                isLiveRoundInProgress(roundCounts) ? "default" : "secondary"
              }
            >
              {liveRoundSpectatorLabel(roundCounts)}
            </Badge>
            {data.cutoff ? (
              <span>
                Corte:{" "}
                {formatLiveResultValue(
                  eventId,
                  data.cutoff.resultValue,
                  "single",
                )}{" "}
                ({data.cutoff.numberOfAttempts} int.)
              </span>
            ) : null}
            {data.timeLimit ? (
              <span>
                Límite:{" "}
                {formatLiveResultValue(
                  eventId,
                  data.timeLimit.centiseconds,
                  "single",
                )}
              </span>
            ) : null}
            {advancement && !advancement.provisional && !isFinal ? (
              <LiveAdvancementNote count={advancement.count} />
            ) : null}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {showCombinedToggle ? (
            <div className="flex items-center gap-2">
              <Switch
                id="combined-results"
                checked={combinedMode}
                onCheckedChange={setCombined}
              />
              <Label htmlFor="combined-results" className="text-sm font-normal">
                Resultados combinados
              </Label>
            </div>
          ) : null}
          {showForecastToggle ? (
            <div className="flex items-center gap-2">
              <Switch
                id="forecast-view"
                checked={forecastMode}
                onCheckedChange={setForecastMode}
              />
              <Label htmlFor="forecast-view" className="text-sm font-normal">
                Vista de pronóstico
              </Label>
            </div>
          ) : null}
          {sortedResults.length > 0 ? (
            <LiveShareButton
              competitionId={competitionId}
              path={`rounds/${encodeURIComponent(activeRoundId)}`}
              title={title}
              filename={`${competitionId}-${activeRoundId}`}
              disabled={!isFinished}
              disabledTitle="Disponible cuando la ronda termine"
              card={buildRoundShareCard({
                competitionName,
                eventId,
                title,
                status: liveRoundSpectatorLabel(roundCounts),
                results: projectorResults,
                competitorsById,
                isFinal,
                hasPendingPlaces,
                isFinished,
                combinedMode: combinedActive,
              })}
            />
          ) : null}
          <Button
            type="button"
            variant="default"
            onClick={() => setProjectorOpen(true)}
          >
            <GalleryVertical />
            Proyectar
          </Button>
        </div>
      </div>

      {error ? (
        <p className="text-sm text-amber-700 dark:text-amber-400">{error}</p>
      ) : null}

      {sortedResults.length === 0 ? (
        <p className="text-muted-foreground">
          Esta ronda aún no tiene resultados. Aparecerán intento por intento
          conforme se capturen.
        </p>
      ) : (
        <div className="overflow-x-auto rounded-xl border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-14 text-center">#</TableHead>
                <TableHead>Competidor</TableHead>
                <TableHead>Región</TableHead>
                {combinedActive ? <TableHead>Ronda</TableHead> : null}
                {Array.from({ length: attemptCount }, (_, i) => (
                  <TableHead key={i} className="text-right tabular-nums">
                    {i + 1}
                  </TableHead>
                ))}
                <TableHead className="pr-3 text-right">Average</TableHead>
                <TableHead className="pr-3 text-right">Single</TableHead>
                {showForecast ? (
                  <>
                    <TableHead className="pr-3 text-right">BPA</TableHead>
                    <TableHead className="pr-3 text-right">WPA</TableHead>
                  </>
                ) : null}
              </TableRow>
            </TableHeader>
            <TableBody>
              {combinedStacked
                ? combinedStacked.rows.map((row) => (
                    <CombinedResultRow
                      key={`${row.result.result_id}-${row.result.round_wcif_id}`}
                      row={row}
                      competitionId={competitionId}
                      competitor={competitorsById.get(row.registrationId)}
                      attemptCount={attemptCount}
                      eventId={eventId}
                      isFinal={isFinal}
                      hasPendingPlaces={hasPendingPlaces}
                      isFinished={isFinished}
                    />
                  ))
                : projectorResults.map((result) => (
                    <ResultRow
                      key={result.result_id}
                      result={result}
                      competitionId={competitionId}
                      competitor={competitorsById.get(result.registration_id)}
                      attemptCount={attemptCount}
                      eventId={eventId}
                      isFinal={isFinal}
                      hasPendingPlaces={hasPendingPlaces}
                      isFinished={isFinished}
                      combinedMode={false}
                      forecastFormat={showForecast ? forecastFormat : null}
                    />
                  ))}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
}

function AttemptCells({
  result,
  attemptCount,
  eventId,
}: {
  result: EnrichedLiveResult;
  attemptCount: number;
  eventId: string;
}) {
  const attemptsByNumber = new Map(
    result.attempts.map((a) => [a.attempt_number, a.value]),
  );
  return (
    <>
      {Array.from({ length: attemptCount }, (_, i) => {
        const value = attemptsByNumber.get(i + 1);
        return (
          <TableCell key={i} className="text-right tabular-nums">
            {value == null ? (
              "—"
            ) : (
              <LiveResultValue eventId={eventId} value={value} type="single" />
            )}
          </TableCell>
        );
      })}
      <TableCell className="whitespace-nowrap pr-3 text-right">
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
      <TableCell className="whitespace-nowrap pr-3 text-right">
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
    </>
  );
}

function ResultRow({
  competitionId,
  result,
  competitor,
  attemptCount,
  eventId,
  isFinal,
  hasPendingPlaces,
  isFinished,
  combinedMode,
  forecastFormat,
}: {
  competitionId: string;
  result: EnrichedLiveResult;
  competitor: EnrichedLiveCompetitor | undefined;
  attemptCount: number;
  eventId: string;
  isFinal: boolean;
  hasPendingPlaces: boolean;
  isFinished: boolean;
  combinedMode: boolean;
  forecastFormat: "ao5" | "mo3" | null;
}) {
  const placeLabel = combinedMode
    ? formatLiveResultPlace(result.global_pos, result.global_pos)
    : formatLiveResultPlace(result.local_pos, result.global_pos);
  const name = competitor?.name ?? `Registrant ${result.registration_id}`;
  const place = combinedMode
    ? (result.global_pos ?? result.local_pos)
    : (result.local_pos ?? result.global_pos);
  const { advancement, medal } = livePlaceHighlight(result, place, {
    isFinal,
    hasPendingPlaces,
    isFinished,
  });
  const forecast =
    forecastFormat != null
      ? forecastFromLiveAttempts(result.attempts, forecastFormat)
      : null;

  return (
    <TableRow>
      <TableCell
        className={livePlaceCellClassName({
          advancement,
          medal,
        })}
      >
        {placeLabel}
      </TableCell>
      <TableCell>
        {competitor ? (
          <Link
            href={liveCompetitorHref(competitionId, competitor)}
            prefetch={false}
            className="font-medium hover:underline"
          >
            {name}
          </Link>
        ) : (
          <span className="font-medium">{name}</span>
        )}
      </TableCell>
      <TableCell>
        <LiveRegion
          countryIso2={competitor?.country_iso2}
          stateId={competitor?.stateId}
          stateName={competitor?.stateName}
        />
      </TableCell>
      <AttemptCells
        result={result}
        attemptCount={attemptCount}
        eventId={eventId}
      />
      {forecast ? (
        <>
          <TableCell className="whitespace-nowrap pr-3 text-right">
            <LiveResultValue
              eventId={eventId}
              value={forecast.bpa}
              type="average"
              muted
            />
          </TableCell>
          <TableCell className="whitespace-nowrap pr-3 text-right">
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
}

function CombinedResultRow({
  competitionId,
  row,
  competitor,
  attemptCount,
  eventId,
  isFinal,
  hasPendingPlaces,
  isFinished,
}: {
  competitionId: string;
  row: CombinedDualRow;
  competitor: EnrichedLiveCompetitor | undefined;
  attemptCount: number;
  eventId: string;
  isFinal: boolean;
  hasPendingPlaces: boolean;
  isFinished: boolean;
}) {
  const name = competitor?.name ?? `Registrant ${row.registrationId}`;
  const { advancement, medal } = livePlaceHighlight(row.result, row.place, {
    isFinal,
    hasPendingPlaces,
    isFinished,
  });
  const placeLabel =
    row.place == null ? "—" : formatLiveResultPlace(row.place, row.place);

  return (
    <TableRow>
      <TableCell
        className={
          row.isFirstInGroup
            ? livePlaceCellClassName({ advancement, medal })
            : undefined
        }
      >
        {row.isFirstInGroup ? placeLabel : null}
      </TableCell>
      <TableCell>
        {row.isFirstInGroup ? (
          competitor ? (
            <Link
              href={liveCompetitorHref(competitionId, competitor)}
              prefetch={false}
              className="font-medium hover:underline"
            >
              {name}
            </Link>
          ) : (
            <span className="font-medium">{name}</span>
          )
        ) : null}
      </TableCell>
      <TableCell>
        {row.isFirstInGroup ? (
          <LiveRegion
            countryIso2={competitor?.country_iso2}
            stateId={competitor?.stateId}
            stateName={competitor?.stateName}
          />
        ) : null}
      </TableCell>
      <TableCell className="text-sm text-muted-foreground whitespace-nowrap">
        {liveRoundNumberLabel(row.result.round_wcif_id)}
      </TableCell>
      <AttemptCells
        result={row.result}
        attemptCount={attemptCount}
        eventId={eventId}
      />
    </TableRow>
  );
}
