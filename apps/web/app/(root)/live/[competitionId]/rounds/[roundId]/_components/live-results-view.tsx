"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { GalleryVertical } from "lucide-react";
import { Badge } from "@workspace/ui/components/badge";
import { Button } from "@workspace/ui/components/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@workspace/ui/components/table";
import { RecordValue } from "@/components/record-badges";
import {
  formatLiveResultValue,
  isLiveFinalRound,
  isLiveRoundInProgress,
  liveAdvancementSummary,
  liveMedalPlace,
  liveResultAdvancementStatus,
  liveRoundEventId,
  liveRoundHasPendingPlaces,
  liveRoundLabel,
  liveRoundSpectatorLabel,
} from "@/lib/live/format";
import { formatLiveResultPlace } from "@/lib/utils";
import type { ScheduledLiveRound } from "@/lib/live/schedule";
import type {
  EnrichedLiveCompetitor,
  EnrichedLiveResult,
  EnrichedLiveRoundDetails,
} from "@/lib/live/types";
import {
  LiveAdvancementNote,
  livePlaceCellClassName,
} from "../../../../_components/live-place-cell";
import { LiveRegion } from "../../../../_components/live-region";
import { useVisiblePoll } from "../../../../_components/use-visible-poll";
import { LiveProjector } from "./live-projector";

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
  const [rounds, setRounds] = useState<ScheduledLiveRound[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [projectorOpen, setProjectorOpen] = useState(false);
  const [roundLoading, setRoundLoading] = useState(false);

  // Sync when the route param changes (e.g. browser back/forward into this page).
  useEffect(() => {
    setActiveRoundId(initialRoundId);
    setData(initial);
  }, [initialRoundId, initial]);

  const fetchRound = useCallback(
    async (roundId: string, { silent }: { silent?: boolean } = {}) => {
      if (!silent) setRoundLoading(true);
      try {
        const response = await fetch(
          `/api/live/${encodeURIComponent(competitionId)}/rounds/${encodeURIComponent(roundId)}`,
        );
        if (!response.ok) {
          setError("No se pudieron actualizar los resultados.");
          return;
        }
        const json = (await response.json()) as {
          success: boolean;
          data?: LiveRoundPayload;
        };
        if (json.success && json.data) {
          setData(json.data);
          setError(null);
        }
      } catch {
        setError("No se pudieron actualizar los resultados.");
      } finally {
        if (!silent) setRoundLoading(false);
      }
    },
    [competitionId],
  );

  const poll = useCallback(() => {
    void fetchRound(activeRoundId, { silent: true });
  }, [fetchRound, activeRoundId]);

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

  const selectRound = useCallback(
    (nextRoundId: string) => {
      if (nextRoundId === activeRoundId) return;
      setActiveRoundId(nextRoundId);
      // Keep projector mounted: avoid App Router remount from router.replace.
      window.history.replaceState(
        null,
        "",
        `/live/${competitionId}/rounds/${encodeURIComponent(nextRoundId)}`,
      );
      void fetchRound(nextRoundId);
    },
    [activeRoundId, competitionId, fetchRound],
  );

  const competitorsById = useMemo(() => {
    const map = new Map<number, EnrichedLiveCompetitor>();
    for (const c of data.competitors) {
      map.set(c.id, c);
    }
    return map;
  }, [data.competitors]);

  const sortedResults = useMemo(() => {
    return [...data.results].sort((a, b) => {
      const aPos = a.local_pos ?? a.global_pos ?? 9999;
      const bPos = b.local_pos ?? b.global_pos ?? 9999;
      return aPos - bPos;
    });
  }, [data.results]);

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
  const advancement = liveAdvancementSummary(sortedResults);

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
              variant={isLiveRoundInProgress(data) ? "default" : "secondary"}
            >
              {liveRoundSpectatorLabel(data)}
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
        <Button
          type="button"
          variant="default"
          onClick={() => setProjectorOpen(true)}
        >
          <GalleryVertical />
          Proyectar
        </Button>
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
                  competitor={competitorsById.get(result.registration_id)}
                  attemptCount={attemptCount}
                  eventId={eventId}
                  isFinal={isFinal}
                  hasPendingPlaces={hasPendingPlaces}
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
  result,
  competitor,
  attemptCount,
  eventId,
  isFinal,
  hasPendingPlaces,
}: {
  result: EnrichedLiveResult;
  competitor: EnrichedLiveCompetitor | undefined;
  attemptCount: number;
  eventId: string;
  isFinal: boolean;
  hasPendingPlaces: boolean;
}) {
  const attemptsByNumber = new Map(
    result.attempts.map((a) => [a.attempt_number, a.value]),
  );
  const placeLabel = formatLiveResultPlace(result.local_pos, result.global_pos);
  const name = competitor?.name ?? `Registrant ${result.registration_id}`;
  const wcaId = competitor?.wca_id;
  const place = result.local_pos ?? result.global_pos;
  const medal = isFinal ? liveMedalPlace(place, { hasPendingPlaces }) : null;
  const advancementStatus = medal ? null : liveResultAdvancementStatus(result);

  return (
    <TableRow>
      <TableCell
        className={livePlaceCellClassName({
          advancement: advancementStatus,
          medal,
        })}
      >
        {placeLabel}
      </TableCell>
      <TableCell>
        {wcaId ? (
          <Link
            href={`/persons/${wcaId}`}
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
            {value == null
              ? "—"
              : formatLiveResultValue(eventId, value, "single")}
          </TableCell>
        );
      })}
      <TableCell className="whitespace-nowrap pr-3 text-right">
        <RecordValue
          regional={result.average_record_tag}
          state={result.stateAverageRecord}
        >
          {formatLiveResultValue(eventId, result.average, "average")}
        </RecordValue>
      </TableCell>
      <TableCell className="whitespace-nowrap pr-3 text-right">
        <RecordValue
          regional={result.single_record_tag}
          state={result.stateSingleRecord}
        >
          {formatLiveResultValue(eventId, result.best, "single")}
        </RecordValue>
      </TableCell>
    </TableRow>
  );
}
