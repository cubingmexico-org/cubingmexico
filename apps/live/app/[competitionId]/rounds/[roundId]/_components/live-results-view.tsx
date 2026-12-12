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
import { mergeDualRoundResults } from "@/lib/dual-rounds";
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

  // Sync when the route param changes (e.g. browser back/forward into this page).
  useEffect(() => {
    setActiveRoundId(initialRoundId);
    setData(initial);
    setSiblingData(null);
    setCombinedMode(false);
  }, [initialRoundId, initial]);

  const linkedRoundId = useMemo(() => {
    const current = rounds.find((round) => round.id === activeRoundId);
    return current?.linkedRoundIds?.[0] ?? null;
  }, [rounds, activeRoundId]);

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

  const display = useMemo(() => {
    if (combinedMode && siblingData) {
      return mergeDualRoundResults({
        activeRoundId,
        activeResults: data.results,
        activeCompetitors: data.competitors,
        siblingResults: siblingData.results,
        siblingCompetitors: siblingData.competitors,
        format: data.format,
      });
    }
    return {
      results: [...data.results].sort((a, b) => {
        const aPos = a.local_pos ?? a.global_pos ?? 9999;
        const bPos = b.local_pos ?? b.global_pos ?? 9999;
        return aPos - bPos;
      }),
      competitors: data.competitors,
    };
  }, [
    combinedMode,
    siblingData,
    activeRoundId,
    data.results,
    data.competitors,
    data.format,
  ]);

  const competitorsById = useMemo(() => {
    const map = new Map<number, EnrichedLiveCompetitor>();
    for (const c of display.competitors) {
      map.set(c.id, c);
    }
    return map;
  }, [display.competitors]);

  const sortedResults = display.results;

  const attemptCount = Math.max(
    1,
    ...sortedResults.map((r) => r.attempts.length),
    data.format === "a" || data.format === "m" ? 5 : 3,
  );

  const eventId = sortedResults[0]?.event_id ?? liveRoundEventId(activeRoundId);
  const title = liveRoundLabel(activeRoundId);
  const competitionName = data.competitionName ?? competitionId;
  const roundIds = useMemo(() => rounds.map((round) => round.id), [rounds]);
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
        results={sortedResults}
        competitorsById={competitorsById}
        loading={roundLoading}
        isFinished={isFinished}
        combinedMode={combinedMode && Boolean(siblingData)}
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
                onCheckedChange={setCombinedMode}
              />
              <Label htmlFor="combined-results" className="text-sm font-normal">
                Resultados combinados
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
                results: sortedResults,
                competitorsById,
                isFinal,
                hasPendingPlaces,
                isFinished,
                combinedMode: combinedMode && Boolean(siblingData),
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
                {Array.from({ length: attemptCount }, (_, i) => (
                  <TableHead key={i} className="text-right tabular-nums">
                    {i + 1}
                  </TableHead>
                ))}
                <TableHead className="pr-3 text-right">Average</TableHead>
                <TableHead className="pr-3 text-right">Single</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {sortedResults.map((result) => (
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
                  combinedMode={combinedMode && Boolean(siblingData)}
                />
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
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
}) {
  const attemptsByNumber = new Map(
    result.attempts.map((a) => [a.attempt_number, a.value]),
  );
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
        >
          {
            <LiveResultValue
              eventId={eventId}
              value={result.average}
              type="average"
            />
          }
        </RecordValue>
      </TableCell>
      <TableCell className="whitespace-nowrap pr-3 text-right">
        <RecordValue
          regional={result.single_record_tag}
          state={result.stateSingleRecord}
        >
          {
            <LiveResultValue
              eventId={eventId}
              value={result.best}
              type="single"
            />
          }
        </RecordValue>
      </TableCell>
    </TableRow>
  );
}
