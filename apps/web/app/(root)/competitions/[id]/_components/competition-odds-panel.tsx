"use client";

import { useEffect, useMemo, useState } from "react";
import type { HistoricalCompetitorSolves } from "@workspace/shared/odds";
import { eventNames } from "@/lib/constants";
import { OddsSimulatorPanel } from "@/components/odds/OddsSimulatorPanel";
import {
  OddsDateRangeFilter,
  useOddsDateRange,
} from "@/components/odds/odds-date-range-filter";
import { Button } from "@workspace/ui/components/button";
import { Checkbox } from "@workspace/ui/components/checkbox";
import { Label } from "@workspace/ui/components/label";
import { Skeleton } from "@workspace/ui/components/skeleton";
import type { OddsEventCompetitors } from "../_lib/queries";

/** Competitors pre-selected when an event is opened (best global positions first). */
const DEFAULT_SELECTION = 16;
/** Matches the cap enforced by `/api/odds/solves`. */
const MAX_SELECTION = 32;

interface CompetitionOddsPanelProps {
  mainEventId: string;
  events: OddsEventCompetitors[];
}

function eventLabel(eventId: string, fallback: string): string {
  return eventNames[eventId] ?? fallback;
}

export function CompetitionOddsPanel({
  mainEventId,
  events,
}: CompetitionOddsPanelProps) {
  const [eventId, setEventId] = useState<string>(
    () =>
      events.find((e) => e.eventId === mainEventId)?.eventId ??
      events[0]?.eventId ??
      "",
  );

  const [selectionByEvent, setSelectionByEvent] = useState<
    Record<string, string[]>
  >(() =>
    Object.fromEntries(
      events.map((e) => [
        e.eventId,
        e.competitors.slice(0, DEFAULT_SELECTION).map((c) => c.wcaId),
      ]),
    ),
  );

  const [solvesByKey, setSolvesByKey] = useState<{
    key: string;
    competitors: HistoricalCompetitorSolves[];
  } | null>(null);

  const currentEvent = events.find((e) => e.eventId === eventId);
  const selectedIds = useMemo(
    () => selectionByEvent[eventId] ?? [],
    [selectionByEvent, eventId],
  );
  const selectedKey = selectedIds.join(",");
  const { startDate, endDate } = useOddsDateRange();
  const requestKey = `${eventId}|${selectedKey}|${startDate ?? ""}|${endDate ?? ""}`;
  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds]);

  useEffect(() => {
    if (!eventId || !selectedKey) return;
    let active = true;
    const params = new URLSearchParams({
      eventId,
      ids: selectedKey,
    });
    if (startDate || endDate) {
      if (startDate) params.set("startDate", startDate);
      if (endDate) params.set("endDate", endDate);
    } else {
      params.set("months", "24");
    }
    fetch(`/api/odds/solves?${params.toString()}`)
      .then((res) => (res.ok ? res.json() : { competitors: [] }))
      .then((data: { competitors?: HistoricalCompetitorSolves[] }) => {
        if (active) {
          setSolvesByKey({
            key: requestKey,
            competitors: data.competitors ?? [],
          });
        }
      })
      .catch(() => {
        if (active) setSolvesByKey({ key: requestKey, competitors: [] });
      });
    return () => {
      active = false;
    };
  }, [eventId, selectedKey, requestKey, startDate, endDate]);

  const setSelection = (ids: string[]) => {
    setSelectionByEvent((prev) => ({ ...prev, [eventId]: ids }));
  };

  const toggleCompetitor = (wcaId: string, checked: boolean) => {
    if (checked) {
      if (selectedSet.has(wcaId) || selectedIds.length >= MAX_SELECTION) return;
      setSelection([...selectedIds, wcaId]);
    } else {
      setSelection(selectedIds.filter((id) => id !== wcaId));
    }
  };

  if (!currentEvent) return null;

  const isLoading = selectedKey !== "" && solvesByKey?.key !== requestKey;
  const competitors =
    solvesByKey?.key === requestKey ? solvesByKey.competitors : [];
  const label = eventLabel(currentEvent.eventId, currentEvent.eventName);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {events.map((ev) => (
          <Button
            key={ev.eventId}
            type="button"
            size="sm"
            variant={ev.eventId === eventId ? "default" : "outline"}
            onClick={() => setEventId(ev.eventId)}
          >
            <span className={`cubing-icon event-${ev.eventId}`} aria-hidden />
            {eventLabel(ev.eventId, ev.eventName)}
          </Button>
        ))}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          Simulación Monte Carlo (5,000 rondas) basada en el historial de los
          competidores seleccionados en {label}.
        </p>
        <OddsDateRangeFilter />
      </div>

      <div className="rounded-lg border p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm font-medium">
            Competidores ({selectedIds.length}/{MAX_SELECTION})
          </p>
          <div className="flex gap-2">
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() =>
                setSelection(
                  currentEvent.competitors
                    .slice(0, DEFAULT_SELECTION)
                    .map((c) => c.wcaId),
                )
              }
            >
              Top {DEFAULT_SELECTION}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => setSelection([])}
            >
              Limpiar
            </Button>
          </div>
        </div>

        <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {currentEvent.competitors.map((c) => {
            const checked = selectedSet.has(c.wcaId);
            const disabled = !checked && selectedIds.length >= MAX_SELECTION;
            return (
              <li key={c.wcaId}>
                <Label
                  className={`font-normal ${
                    disabled ? "opacity-50" : "cursor-pointer"
                  }`}
                >
                  <Checkbox
                    checked={checked}
                    disabled={disabled}
                    onCheckedChange={(value) =>
                      toggleCompetitor(c.wcaId, value === true)
                    }
                  />
                  <span className="font-medium">{c.name ?? c.wcaId}</span>
                  {c.globalPos != null && (
                    <span className="text-xs text-muted-foreground">
                      #{c.globalPos}
                    </span>
                  )}
                </Label>
              </li>
            );
          })}
        </ul>
      </div>

      {selectedIds.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          Selecciona al menos un competidor para simular probabilidades.
        </p>
      ) : isLoading ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <Skeleton className="h-9 w-40" />
            <Skeleton className="h-9 w-36" />
            <Skeleton className="ml-auto h-9 w-28" />
          </div>
          <div className="overflow-hidden rounded-lg border">
            <div className="border-b px-4 py-2.5">
              <Skeleton className="h-4 w-full" />
            </div>
            <div className="divide-y">
              {Array.from({ length: 6 }, (_, idx) => (
                <div key={idx} className="flex items-center gap-4 px-4 py-3">
                  <Skeleton className="h-4 w-6" />
                  <Skeleton className="h-4 w-40" />
                  <Skeleton className="ml-auto h-4 w-16" />
                  <Skeleton className="h-4 w-16" />
                  <Skeleton className="h-4 w-16" />
                </div>
              ))}
            </div>
          </div>
          <Skeleton className="h-64 w-full rounded-lg" />
        </div>
      ) : (
        <OddsSimulatorPanel
          key={requestKey}
          eventId={currentEvent.eventId}
          competitors={competitors}
          allowPartialSolves
          showHistoryTrend
          exportFileStem={currentEvent.eventId}
          historyRange={{ startDate, endDate }}
        />
      )}
    </div>
  );
}
