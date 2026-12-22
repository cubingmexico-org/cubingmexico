"use client";

import { useEffect, useMemo, useState } from "react";
import {
  fitCompetitorStats,
  getOddsEventFormat,
  runSimulations,
  type HistoricalCompetitorSolves,
} from "@workspace/shared/odds";
import { Button } from "@workspace/ui/components/button";

export interface LiveOddsCompetitorInput {
  wcaId: string;
  name: string;
  attempts: number[];
}

interface LiveFinalsOddsProps {
  competitionId: string;
  eventId: string;
  competitors: ReadonlyArray<LiveOddsCompetitorInput>;
}

const MS_PER_DAY = 86_400_000;

function formatPct(p: number): string {
  if (p < 0.001 && p > 0) return "<0.1%";
  return `${(p * 100).toFixed(1)}%`;
}

export function LiveFinalsOdds({
  competitionId,
  eventId,
  competitors,
}: LiveFinalsOddsProps) {
  const [open, setOpen] = useState(false);
  const [referenceMs] = useState(() => Date.now());
  const [history, setHistory] = useState<HistoricalCompetitorSolves[]>([]);
  const [loading, setLoading] = useState(false);

  const wcaIds = useMemo(
    () =>
      competitors
        .map((c) => c.wcaId)
        .filter((id) => /^[0-9]{4}[A-Z]{4}[0-9]{2}$/.test(id))
        .slice(0, 24),
    [competitors],
  );

  useEffect(() => {
    if (!open || wcaIds.length === 0) return;
    let active = true;
    setLoading(true);
    void fetch(
      `/api/live/${encodeURIComponent(competitionId)}/odds-history?eventId=${encodeURIComponent(eventId)}&ids=${encodeURIComponent(wcaIds.join(","))}`,
    )
      .then((res) => (res.ok ? res.json() : { competitors: [] }))
      .then((data: { competitors?: HistoricalCompetitorSolves[] }) => {
        if (!active) return;
        setHistory(data.competitors ?? []);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [open, competitionId, eventId, wcaIds]);

  const results = useMemo(() => {
    if (!open || history.length === 0) return [];
    const attemptsById = new Map(competitors.map((c) => [c.wcaId, c.attempts]));
    const format = getOddsEventFormat(eventId);

    const inputs = history.map((h) => ({
      id: h.id,
      name: h.name,
      stateId: h.stateId,
      stats: fitCompetitorStats(
        h.batches.map((b) => ({
          daysSince: Math.max(
            0,
            (referenceMs - Date.parse(b.date)) / MS_PER_DAY,
          ),
          solves: [...b.solves],
        })),
        180,
      ),
      enteredResults: attemptsById.get(h.id) ?? [],
    }));

    return runSimulations(inputs, {
      format,
      includeDnf: true,
      simulationCount: 4000,
      recordHistograms: false,
      seed: 2026,
    }).sort((a, b) => a.expectedRank - b.expectedRank);
  }, [open, history, competitors, eventId, referenceMs]);

  if (wcaIds.length < 2) return null;

  return (
    <section className="container mx-auto px-4 pb-8">
      <div className="rounded-lg border p-4 space-y-4">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold">Probabilidades en vivo</h2>
            <p className="text-xs text-muted-foreground">
              Simulación Monte Carlo (4,000 rondas) combinando historial
              reciente e intentos ya registrados en esta ronda.
            </p>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setOpen((v) => !v)}
          >
            {open ? "Ocultar" : "Mostrar"}
          </Button>
        </div>

        {open && (
          <>
            {loading ? (
              <p className="text-sm text-muted-foreground">
                Calculando probabilidades...
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-muted/50 text-left">
                    <tr>
                      <th className="px-3 py-2 font-medium">#</th>
                      <th className="px-3 py-2 font-medium">Competidor</th>
                      <th className="px-3 py-2 font-medium text-right">
                        Ganar
                      </th>
                      <th className="px-3 py-2 font-medium text-right">
                        Podio
                      </th>
                      <th className="px-3 py-2 font-medium text-right">
                        Pos. esp.
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {results.map((r, idx) => (
                      <tr key={r.id} className="border-t">
                        <td className="px-3 py-1.5 text-muted-foreground">
                          {idx + 1}
                        </td>
                        <td className="px-3 py-1.5 font-medium">{r.name}</td>
                        <td className="px-3 py-1.5 text-right font-semibold text-emerald-600 dark:text-emerald-400">
                          {formatPct(r.winProbability)}
                        </td>
                        <td className="px-3 py-1.5 text-right">
                          {formatPct(r.podiumProbability)}
                        </td>
                        <td className="px-3 py-1.5 text-right">
                          {r.expectedRank.toFixed(2)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}
      </div>
    </section>
  );
}
