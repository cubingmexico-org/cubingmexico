"use client";

import { useEffect, useMemo, useState } from "react";
import { buildObservedHistogram } from "@workspace/shared/odds";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@workspace/ui/components/select";
import { Skeleton } from "@workspace/ui/components/skeleton";
import {
  RankHistoryChart,
  type RankHistoryDatum,
} from "@/components/charts/RankHistoryChart";
import { SolveHistogram } from "@/components/charts/SolveHistogram";

const EVENTS = [
  { id: "333", label: "3x3x3" },
  { id: "222", label: "2x2x2" },
  { id: "444", label: "4x4x4" },
  { id: "555", label: "5x5x5" },
  { id: "333oh", label: "3x3x3 OH" },
  { id: "333bf", label: "3x3x3 BLD" },
  { id: "pyram", label: "Pyraminx" },
  { id: "skewb", label: "Skewb" },
  { id: "minx", label: "Megaminx" },
  { id: "sq1", label: "Square-1" },
  { id: "clock", label: "Clock" },
  { id: "kinch", label: "Kinch" },
];

interface PersonAnalyticsSectionProps {
  personId: string;
}

export function PersonAnalyticsSection({
  personId,
}: PersonAnalyticsSectionProps) {
  const [eventId, setEventId] = useState("333");
  const [rankType, setRankType] = useState<"average" | "single">("average");
  const [history, setHistory] = useState<RankHistoryDatum[]>([]);
  const [solves, setSolves] = useState<number[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const effectiveType = eventId === "kinch" ? "kinch" : rankType;
    setLoading(true);
    void fetch(
      `/api/odds/rank-history?personId=${encodeURIComponent(personId)}&eventId=${encodeURIComponent(eventId)}&rankType=${effectiveType}`,
    )
      .then((res) => (res.ok ? res.json() : { history: [], solves: [] }))
      .then((data: { history?: RankHistoryDatum[]; solves?: number[] }) => {
        if (!active) return;
        setHistory(data.history ?? []);
        setSolves(data.solves ?? []);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [personId, eventId, rankType]);

  const histogramBins = useMemo(
    () => buildObservedHistogram(solves, eventId === "333fm"),
    [solves, eventId],
  );

  return (
    <section className="rounded-lg border p-4 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="text-base font-semibold">
          Historial de ranking y consistencia
        </h3>
        <div className="flex items-center gap-2">
          <Select value={eventId} onValueChange={setEventId}>
            <SelectTrigger size="sm" aria-label="Evento">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {EVENTS.map((ev) => (
                <SelectItem key={ev.id} value={ev.id}>
                  {ev.id !== "kinch" && (
                    <span
                      className={`cubing-icon event-${ev.id}`}
                      aria-hidden
                    />
                  )}
                  {ev.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {eventId !== "kinch" && (
            <Select
              value={rankType}
              onValueChange={(value) =>
                setRankType(value === "single" ? "single" : "average")
              }
            >
              <SelectTrigger size="sm" aria-label="Tipo de ranking">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="average">Promedio</SelectItem>
                <SelectItem value="single">Single</SelectItem>
              </SelectContent>
            </Select>
          )}
        </div>
      </div>

      {loading ? (
        <div className="grid gap-6 md:grid-cols-2">
          <div className="space-y-2">
            <Skeleton className="h-4 w-56" />
            <Skeleton className="h-64 w-full rounded-lg" />
          </div>
          {eventId !== "kinch" && (
            <div className="space-y-2">
              <Skeleton className="h-4 w-64" />
              <Skeleton className="h-64 w-full rounded-lg" />
            </div>
          )}
        </div>
      ) : (
        <div className="grid gap-6 md:grid-cols-2">
          <div className="space-y-2">
            <h4 className="text-sm font-medium">
              Evolución de ranking (Nacional / Estatal)
            </h4>
            <RankHistoryChart data={history} />
          </div>
          {eventId !== "kinch" && (
            <SolveHistogram
              bins={histogramBins}
              isFmc={eventId === "333fm"}
              title="Distribución de resoluciones (últimos 3 años)"
            />
          )}
        </div>
      )}
    </section>
  );
}
