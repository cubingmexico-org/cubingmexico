"use client";

import { useMemo, useState } from "react";
import {
  fitCompetitorStats,
  getOddsEventFormat,
  runOddsHistory,
  runSimulations,
  type CompetitorSimulationResult,
  type HistoricalCompetitorSolves,
} from "@workspace/shared/odds";
import { SolveHistogram } from "@/components/charts/SolveHistogram";
import { RankProbabilityChart } from "@/components/charts/RankProbabilityChart";
import { OddsTrendAreaChart } from "@/components/charts/OddsTrendAreaChart";
import { Button } from "@workspace/ui/components/button";
import { Input } from "@workspace/ui/components/input";
import { Switch } from "@workspace/ui/components/switch";
import { Label } from "@workspace/ui/components/label";

interface OddsSimulatorPanelProps {
  eventId: string;
  competitors: ReadonlyArray<HistoricalCompetitorSolves>;
  /** Optional pre-filled partial round results keyed by competitor WCA ID */
  initialEnteredResults?: Record<string, number[]>;
  /** Allow editing partial solves inline (e.g. What-If simulator) */
  allowPartialSolves?: boolean;
  /** Show 12-month odds trend tab */
  showHistoryTrend?: boolean;
}

const MS_PER_DAY = 86_400_000;

function formatPct(p: number): string {
  if (p < 0.001 && p > 0) return "<0.1%";
  return `${(p * 100).toFixed(1)}%`;
}

function formatMean(mean: number | null, isFmc: boolean): string {
  if (mean == null) return "—";
  if (isFmc) return mean.toFixed(1);
  return `${(mean / 100).toFixed(2)}s`;
}

export function OddsSimulatorPanel({
  eventId,
  competitors,
  initialEnteredResults,
  allowPartialSolves = false,
  showHistoryTrend = true,
}: OddsSimulatorPanelProps) {
  const [halfLifeDays, setHalfLifeDays] = useState(180);
  const [referenceMs] = useState(() => Date.now());
  const [includeDnf, setIncludeDnf] = useState(true);
  const [selectedId, setSelectedId] = useState<string | null>(
    competitors[0]?.id ?? null,
  );
  const [showTrend, setShowTrend] = useState(false);
  const [enteredByPerson, setEnteredByPerson] = useState<
    Record<string, string>
  >(() => {
    const init: Record<string, string> = {};
    if (initialEnteredResults) {
      for (const [id, vals] of Object.entries(initialEnteredResults)) {
        init[id] = vals
          .filter((v) => v !== 0)
          .map((v) => (v < 0 ? "DNF" : (v / 100).toFixed(2)))
          .join(", ");
      }
    }
    return init;
  });

  const format = getOddsEventFormat(eventId);
  const isFmc = format === "fmc";

  const results: CompetitorSimulationResult[] = useMemo(() => {
    const simInputs = competitors.map((comp) => {
      const batches = comp.batches.map((b) => ({
        daysSince: Math.max(0, (referenceMs - Date.parse(b.date)) / MS_PER_DAY),
        solves: [...b.solves],
      }));

      let enteredResults: number[] | undefined =
        initialEnteredResults?.[comp.id];
      if (allowPartialSolves && enteredByPerson[comp.id]) {
        enteredResults = enteredByPerson[comp.id]!.split(",")
          .map((token) => token.trim().toUpperCase())
          .filter(Boolean)
          .map((token) => {
            if (token === "DNF" || token === "DNS") return -1;
            const num = Number(token);
            if (!Number.isFinite(num) || num <= 0) return 0;
            return isFmc ? Math.round(num) : Math.round(num * 100);
          });
      }

      return {
        id: comp.id,
        name: comp.name,
        stateId: comp.stateId,
        stats: fitCompetitorStats(batches, halfLifeDays),
        enteredResults,
      };
    });

    return runSimulations(simInputs, {
      format,
      includeDnf,
      simulationCount: 5000,
      recordHistograms: true,
      seed: 2026,
    }).sort((a, b) => a.expectedRank - b.expectedRank);
  }, [
    competitors,
    format,
    halfLifeDays,
    includeDnf,
    initialEnteredResults,
    allowPartialSolves,
    enteredByPerson,
    isFmc,
    referenceMs,
  ]);

  const history = useMemo(() => {
    if (!showTrend || !showHistoryTrend || competitors.length === 0) return [];
    return runOddsHistory(competitors, {
      format,
      steps: 12,
      halfLifeDays,
      includeDnf,
      simulationCount: 1500,
      seed: 2026,
    });
  }, [
    showTrend,
    showHistoryTrend,
    competitors,
    format,
    halfLifeDays,
    includeDnf,
  ]);

  const selected =
    results.find((r) => r.id === selectedId) ?? results[0] ?? null;

  if (competitors.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        Agrega al menos un competidor con resultados oficiales para simular
        probabilidades.
      </p>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-6 rounded-lg border p-4">
        <div className="flex items-center gap-2">
          <Label htmlFor="half-life-input" className="text-sm">
            Vida media (días):
          </Label>
          <Input
            id="half-life-input"
            type="number"
            min={30}
            max={730}
            step={30}
            value={halfLifeDays}
            onChange={(e) =>
              setHalfLifeDays(Math.max(30, Number(e.target.value) || 180))
            }
            className="w-24"
          />
        </div>

        <div className="flex items-center gap-2">
          <Switch
            id="include-dnf-switch"
            checked={includeDnf}
            onCheckedChange={setIncludeDnf}
          />
          <Label htmlFor="include-dnf-switch" className="text-sm">
            Incluir tasa de DNF
          </Label>
        </div>

        {showHistoryTrend && (
          <Button
            type="button"
            variant={showTrend ? "default" : "outline"}
            size="sm"
            onClick={() => setShowTrend((v) => !v)}
          >
            {showTrend
              ? "Ocultar tendencia 12 meses"
              : "Ver tendencia 12 meses"}
          </Button>
        )}
      </div>

      {showTrend && history.length > 0 && (
        <div className="rounded-lg border p-4 space-y-2">
          <h3 className="text-base font-semibold">
            Evolución de probabilidad de victoria (últimos 12 meses)
          </h3>
          <OddsTrendAreaChart history={history} metric="win" />
        </div>
      )}

      <div className="overflow-x-auto rounded-lg border">
        <table className="w-full text-sm">
          <thead className="bg-muted/50 text-left">
            <tr>
              <th className="px-3 py-2 font-medium">#</th>
              <th className="px-3 py-2 font-medium">Competidor</th>
              <th className="px-3 py-2 font-medium text-right">Ganar</th>
              <th className="px-3 py-2 font-medium text-right">Podio</th>
              <th className="px-3 py-2 font-medium text-right">Pos. esp.</th>
              <th className="px-3 py-2 font-medium text-right">Media pond.</th>
              <th className="px-3 py-2 font-medium text-right">Muestra</th>
              {allowPartialSolves && (
                <th className="px-3 py-2 font-medium">
                  Intentos parciales (ej. 8.45, DNF)
                </th>
              )}
            </tr>
          </thead>
          <tbody>
            {results.map((r, idx) => (
              <tr
                key={r.id}
                onClick={() => setSelectedId(r.id)}
                className={`cursor-pointer border-t transition-colors hover:bg-muted/40 ${
                  selected?.id === r.id ? "bg-muted/60" : ""
                }`}
              >
                <td className="px-3 py-2 text-muted-foreground">{idx + 1}</td>
                <td className="px-3 py-2 font-medium">{r.name}</td>
                <td className="px-3 py-2 text-right font-semibold text-emerald-600 dark:text-emerald-400">
                  {formatPct(r.winProbability)}
                </td>
                <td className="px-3 py-2 text-right">
                  {formatPct(r.podiumProbability)}
                </td>
                <td className="px-3 py-2 text-right">
                  {r.expectedRank.toFixed(2)}
                </td>
                <td className="px-3 py-2 text-right">
                  {formatMean(r.weightedMean, isFmc)}
                </td>
                <td className="px-3 py-2 text-right text-muted-foreground">
                  {r.sampleSize}
                </td>
                {allowPartialSolves && (
                  <td
                    className="px-3 py-1.5"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <Input
                      value={enteredByPerson[r.id] ?? ""}
                      onChange={(e) =>
                        setEnteredByPerson((prev) => ({
                          ...prev,
                          [r.id]: e.target.value,
                        }))
                      }
                      placeholder={isFmc ? "26, 28" : "8.50, 9.10, DNF"}
                      className="h-8 text-xs"
                    />
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {selected && (
        <div className="grid gap-6 md:grid-cols-2 rounded-lg border p-4">
          <RankProbabilityChart
            rankProbabilities={selected.rankProbabilities}
            competitorName={selected.name}
          />
          <SolveHistogram
            bins={selected.averageHistogram}
            isFmc={isFmc}
            title={`Distribución simulada de promedio — ${selected.name}`}
          />
        </div>
      )}
    </div>
  );
}
