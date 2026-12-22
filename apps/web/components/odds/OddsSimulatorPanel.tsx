"use client";

import { useMemo, useState } from "react";
import {
  fitCompetitorStats,
  getNumSolvesForFormat,
  getOddsEventFormat,
  parsePartialSolves,
  runOddsHistory,
  runSimulations,
  splitPartialSlots,
  updatePartialSlot,
  type CompetitorSimulationResult,
  type HistoricalCompetitorSolves,
} from "@workspace/shared/odds";
import { AttemptInputs } from "@/components/odds/attempt-inputs";
import { SolveHistogram } from "@/components/charts/SolveHistogram";
import { RankProbabilityChart } from "@/components/charts/RankProbabilityChart";
import { OddsTrendAreaChart } from "@/components/charts/OddsTrendAreaChart";
import { OverlayHistogram } from "@/components/charts/OverlayHistogram";
import { WinShareDonut } from "@/components/charts/WinShareDonut";
import { Button } from "@workspace/ui/components/button";
import { Input } from "@workspace/ui/components/input";
import { Switch } from "@workspace/ui/components/switch";
import { Label } from "@workspace/ui/components/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@workspace/ui/components/table";
import {
  downloadTextFile,
  toOddsCsv,
  toOddsExportRows,
  toOddsJson,
} from "@/lib/odds-export";
import type { OddsDateRange } from "@/lib/odds-date-range";

interface OddsSimulatorPanelProps {
  eventId: string;
  competitors: ReadonlyArray<HistoricalCompetitorSolves>;
  /** Optional pre-filled partial round results keyed by competitor WCA ID */
  initialEnteredResults?: Record<string, number[]>;
  /** Allow editing partial solves inline (e.g. What-If simulator) */
  allowPartialSolves?: boolean;
  /** Show 12-month odds trend tab */
  showHistoryTrend?: boolean;
  /** Controlled half-life (days). Uncontrolled when omitted. */
  halfLifeDays?: number;
  onHalfLifeDaysChange?: (days: number) => void;
  /** Controlled DNF toggle. Uncontrolled when omitted. */
  includeDnf?: boolean;
  onIncludeDnfChange?: (value: boolean) => void;
  /** Controlled partial solves keyed by WCA ID. Uncontrolled when omitted. */
  enteredByPerson?: Record<string, string>;
  onEnteredByPersonChange?: (value: Record<string, string>) => void;
  /** Label used in exported file names, e.g. the event id */
  exportFileStem?: string;
  /** History range the competitors' solves came from (recorded in JSON exports) */
  historyRange?: OddsDateRange;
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
  halfLifeDays: halfLifeDaysProp,
  onHalfLifeDaysChange,
  includeDnf: includeDnfProp,
  onIncludeDnfChange,
  enteredByPerson: enteredByPersonProp,
  onEnteredByPersonChange,
  exportFileStem,
  historyRange,
}: OddsSimulatorPanelProps) {
  const [internalHalfLife, setInternalHalfLife] = useState(180);
  const halfLifeDays = halfLifeDaysProp ?? internalHalfLife;
  const setHalfLifeDays = onHalfLifeDaysChange ?? setInternalHalfLife;

  const [referenceMs] = useState(() => Date.now());

  const [internalIncludeDnf, setInternalIncludeDnf] = useState(true);
  const includeDnf = includeDnfProp ?? internalIncludeDnf;
  const setIncludeDnf = onIncludeDnfChange ?? setInternalIncludeDnf;

  const [selectedId, setSelectedId] = useState<string | null>(
    competitors[0]?.id ?? null,
  );
  const [showTrend, setShowTrend] = useState(false);
  const [internalEntered, setInternalEntered] = useState<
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

  const enteredByPerson = enteredByPersonProp ?? internalEntered;
  const setEnteredByPerson = (
    updater: (prev: Record<string, string>) => Record<string, string>,
  ) => {
    const next = updater(enteredByPerson);
    if (onEnteredByPersonChange) {
      onEnteredByPersonChange(next);
    } else {
      setInternalEntered(next);
    }
  };

  const format = getOddsEventFormat(eventId);
  const isFmc = format === "fmc";
  const attemptCount = getNumSolvesForFormat(format);

  const results: CompetitorSimulationResult[] = useMemo(() => {
    const simInputs = competitors.map((comp) => {
      const batches = comp.batches.map((b) => ({
        daysSince: Math.max(0, (referenceMs - Date.parse(b.date)) / MS_PER_DAY),
        solves: [...b.solves],
      }));

      let enteredResults: number[] | undefined =
        initialEnteredResults?.[comp.id];
      if (allowPartialSolves && enteredByPerson[comp.id]) {
        enteredResults = parsePartialSolves(
          splitPartialSlots(enteredByPerson[comp.id], attemptCount),
          isFmc,
        ).values;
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
    attemptCount,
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

      <div className="flex flex-wrap justify-end gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={results.length === 0}
          onClick={() => {
            const rows = toOddsExportRows(results, isFmc);
            const stem = `odds-${exportFileStem ?? eventId}`;
            downloadTextFile(`${stem}.csv`, toOddsCsv(rows), "text/csv");
          }}
        >
          Descargar CSV
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={results.length === 0}
          onClick={() => {
            const rows = toOddsExportRows(results, isFmc);
            const stem = `odds-${exportFileStem ?? eventId}`;
            downloadTextFile(
              `${stem}.json`,
              toOddsJson(rows, {
                eventId,
                startDate: historyRange?.startDate,
                endDate: historyRange?.endDate,
                halfLifeDays,
                includeDnf,
              }),
              "application/json",
            );
          }}
        >
          Descargar JSON
        </Button>
      </div>

      <div className="rounded-lg border">
        <Table>
          <TableHeader className="bg-muted/50">
            <TableRow>
              <TableHead className="px-3">#</TableHead>
              <TableHead className="px-3">Competidor</TableHead>
              <TableHead className="px-3 text-right">Ganar</TableHead>
              <TableHead className="px-3 text-right">Podio</TableHead>
              <TableHead className="px-3 text-right">Pos. esp.</TableHead>
              <TableHead className="px-3 text-right">Media pond.</TableHead>
              <TableHead className="px-3 text-right">Muestra</TableHead>
              {allowPartialSolves && (
                <TableHead className="px-3">
                  Intentos conocidos (ej. 8.45, DNF)
                </TableHead>
              )}
            </TableRow>
          </TableHeader>
          <TableBody>
            {results.map((r, idx) => (
              <TableRow
                key={r.id}
                onClick={() => setSelectedId(r.id)}
                data-state={selected?.id === r.id ? "selected" : undefined}
                className="cursor-pointer"
              >
                <TableCell className="px-3 text-muted-foreground">
                  {idx + 1}
                </TableCell>
                <TableCell className="px-3 font-medium">{r.name}</TableCell>
                <TableCell className="px-3 text-right font-semibold text-emerald-600 dark:text-emerald-400">
                  {formatPct(r.winProbability)}
                </TableCell>
                <TableCell className="px-3 text-right">
                  {formatPct(r.podiumProbability)}
                </TableCell>
                <TableCell className="px-3 text-right">
                  {r.expectedRank.toFixed(2)}
                </TableCell>
                <TableCell className="px-3 text-right">
                  {formatMean(r.weightedMean, isFmc)}
                </TableCell>
                <TableCell className="px-3 text-right text-muted-foreground">
                  {r.sampleSize}
                </TableCell>
                {allowPartialSolves && (
                  <TableCell
                    className="px-3 py-1.5"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <AttemptInputs
                      competitorName={r.name}
                      attempts={splitPartialSlots(
                        enteredByPerson[r.id],
                        attemptCount,
                      )}
                      isFmc={isFmc}
                      onChange={(index, value) =>
                        setEnteredByPerson((prev) =>
                          updatePartialSlot(
                            prev,
                            r.id,
                            index,
                            value,
                            attemptCount,
                          ),
                        )
                      }
                    />
                  </TableCell>
                )}
              </TableRow>
            ))}
          </TableBody>
        </Table>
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

      {results.length > 1 && (
        <div className="grid gap-6 md:grid-cols-2 rounded-lg border p-4">
          <WinShareDonut
            results={results}
            title="Reparto de probabilidad de victoria"
          />
          <OverlayHistogram
            series={results.slice(0, 4).map((r) => ({
              id: r.id,
              name: r.name,
              bins: r.averageHistogram,
            }))}
            isFmc={isFmc}
            title="Distribución de promedio — top 4 esperado"
          />
        </div>
      )}
    </div>
  );
}
