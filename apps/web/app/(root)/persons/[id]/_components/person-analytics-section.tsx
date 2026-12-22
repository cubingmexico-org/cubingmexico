"use client";

import { useEffect, useMemo, useState } from "react";
import { buildObservedHistogram } from "@workspace/shared/odds";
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
          <select
            aria-label="Evento"
            value={eventId}
            onChange={(e) => setEventId(e.target.value)}
            className="h-8 rounded-md border bg-background px-2 text-xs"
          >
            {EVENTS.map((ev) => (
              <option key={ev.id} value={ev.id}>
                {ev.label}
              </option>
            ))}
          </select>
          {eventId !== "kinch" && (
            <select
              aria-label="Tipo de ranking"
              value={rankType}
              onChange={(e) =>
                setRankType(e.target.value === "single" ? "single" : "average")
              }
              className="h-8 rounded-md border bg-background px-2 text-xs"
            >
              <option value="average">Promedio</option>
              <option value="single">Single</option>
            </select>
          )}
        </div>
      </div>

      {loading ? (
        <p className="text-sm text-muted-foreground">
          Cargando estadísticas...
        </p>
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
