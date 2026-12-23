"use client";

import { useEffect, useMemo, useState } from "react";
import {
  parseAsArrayOf,
  parseAsBoolean,
  parseAsInteger,
  parseAsString,
  useQueryStates,
} from "nuqs";
import { OddsSimulatorPanel } from "@/components/odds/OddsSimulatorPanel";
import { PersonSearchSelect } from "@/components/person-search-select";
import {
  OddsDateRangeFilter,
  useOddsDateRange,
} from "@/components/odds/odds-date-range-filter";
import type { OddsDateRange } from "@/lib/odds-date-range";
import type { HistoricalCompetitorSolves } from "@workspace/shared/odds";
import { X } from "lucide-react";
import { Badge } from "@workspace/ui/components/badge";
import { Button } from "@workspace/ui/components/button";
import { Input } from "@workspace/ui/components/input";
import { Label } from "@workspace/ui/components/label";
import { Skeleton } from "@workspace/ui/components/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@workspace/ui/components/select";

const COMMON_EVENTS = [
  { id: "333", label: "3x3x3" },
  { id: "222", label: "2x2x2" },
  { id: "444", label: "4x4x4" },
  { id: "555", label: "5x5x5" },
  { id: "666", label: "6x6x6" },
  { id: "777", label: "7x7x7" },
  { id: "333bf", label: "3x3x3 Blindfolded" },
  { id: "333fm", label: "3x3x3 FMC" },
  { id: "333oh", label: "3x3x3 OH" },
  { id: "clock", label: "Clock" },
  { id: "minx", label: "Megaminx" },
  { id: "pyram", label: "Pyraminx" },
  { id: "skewb", label: "Skewb" },
  { id: "sq1", label: "Square-1" },
];

const WCA_ID_RE = /^[0-9]{4}[A-Z]{4}[0-9]{2}$/;
const MAX_COMPETITORS = 32;

interface SimuladorClientProps {
  initialEventId: string;
  initialIds: string[];
}

/** Parses the partial-solves URL value (a JSON object of WCA ID -> text). */
function parsePartials(raw: string): Record<string, string> {
  if (!raw) return {};
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return {};
    }
    const entries = Object.entries(parsed).filter(
      (entry): entry is [string, string] =>
        WCA_ID_RE.test(entry[0]) && typeof entry[1] === "string",
    );
    return Object.fromEntries(entries);
  } catch {
    return {};
  }
}

export function SimuladorClient({
  initialEventId,
  initialIds,
}: SimuladorClientProps) {
  // All simulator state lives in the URL so a shared link reproduces the same simulation.
  const [query, setQuery] = useQueryStates(
    {
      event: parseAsString.withDefault(initialEventId),
      ids: parseAsArrayOf(parseAsString).withDefault(initialIds),
      hl: parseAsInteger.withDefault(180),
      dnf: parseAsBoolean.withDefault(true),
      partials: parseAsString.withDefault(""),
    },
    { history: "replace", shallow: true },
  );

  const [wcaIdInput, setWcaIdInput] = useState("");
  const [competitors, setCompetitors] = useState<HistoricalCompetitorSolves[]>(
    [],
  );
  const [loading, setLoading] = useState(false);

  const eventId = query.event;
  const idsKey = query.ids.filter(Boolean).join(",");
  const wcaIds = useMemo(
    () => (idsKey ? idsKey.split(",").filter((id) => WCA_ID_RE.test(id)) : []),
    [idsKey],
  );
  const enteredByPerson = useMemo(
    () => parsePartials(query.partials),
    [query.partials],
  );
  const { startDate, endDate } = useOddsDateRange();
  const historyRange: OddsDateRange = { startDate, endDate };

  useEffect(() => {
    let active = true;

    async function loadCompetitors() {
      if (wcaIds.length === 0) {
        setCompetitors([]);
        return;
      }
      setLoading(true);
      try {
        const params = new URLSearchParams({
          eventId,
          ids: wcaIds.join(","),
        });
        if (startDate || endDate) {
          if (startDate) params.set("startDate", startDate);
          if (endDate) params.set("endDate", endDate);
        } else {
          params.set("months", "24");
        }
        const res = await fetch(`/api/odds/solves?${params.toString()}`);
        if (res.ok && active) {
          const data = (await res.json()) as {
            competitors: HistoricalCompetitorSolves[];
          };
          setCompetitors(data.competitors);
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    void loadCompetitors();
    return () => {
      active = false;
    };
  }, [wcaIds, eventId, startDate, endDate]);

  const addWcaIds = (ids: string[]) => {
    if (ids.length === 0) return;
    void setQuery({
      ids: Array.from(new Set([...wcaIds, ...ids])).slice(0, MAX_COMPETITORS),
    });
  };

  const handleAddId = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = wcaIdInput
      .split(/[,\s]+/)
      .map((s) => s.trim().toUpperCase())
      .filter((s) => WCA_ID_RE.test(s));
    if (cleaned.length === 0) return;
    addWcaIds(cleaned);
    setWcaIdInput("");
  };

  return (
    <div className="space-y-6">
      <form
        onSubmit={handleAddId}
        className="flex flex-wrap items-end gap-4 rounded-lg border p-4"
      >
        <div className="space-y-1">
          <Label htmlFor="sim-event">Evento</Label>
          <Select
            value={eventId}
            onValueChange={(value) => setQuery({ event: value })}
          >
            <SelectTrigger id="sim-event">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {COMMON_EVENTS.map((ev) => (
                <SelectItem key={ev.id} value={ev.id}>
                  <span className={`cubing-icon event-${ev.id}`} aria-hidden />
                  {ev.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="min-w-[220px] space-y-1">
          <Label>Buscar competidor por nombre</Label>
          <PersonSearchSelect
            value={null}
            placeholder="Buscar por nombre o WCA ID..."
            onSelect={(wcaId) => addWcaIds([wcaId])}
          />
        </div>

        <div className="flex-1 min-w-[220px] space-y-1">
          <Label htmlFor="sim-wca-id">
            Agregar WCA ID (uno o varios separados por coma)
          </Label>
          <Input
            id="sim-wca-id"
            value={wcaIdInput}
            onChange={(e) => setWcaIdInput(e.target.value)}
            placeholder="Ej. 2018SANT01, 2019LOPE02"
          />
        </div>

        <Button type="submit">Agregar</Button>
      </form>

      {wcaIds.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {wcaIds.map((id) => (
            <Badge
              key={id}
              variant="outline"
              className="gap-1.5 rounded-full px-3 py-1"
            >
              {id}
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={() =>
                  setQuery({ ids: wcaIds.filter((item) => item !== id) })
                }
                className="size-4 rounded-full text-muted-foreground hover:text-foreground"
                aria-label={`Quitar ${id}`}
              >
                <X className="size-3" />
              </Button>
            </Badge>
          ))}
        </div>
      )}

      <OddsDateRangeFilter />

      {loading ? (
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
              {Array.from({ length: 5 }, (_, idx) => (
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
          eventId={eventId}
          competitors={competitors}
          allowPartialSolves
          showHistoryTrend
          halfLifeDays={query.hl}
          onHalfLifeDaysChange={(days) => setQuery({ hl: days })}
          includeDnf={query.dnf}
          onIncludeDnfChange={(value) => setQuery({ dnf: value })}
          enteredByPerson={enteredByPerson}
          onEnteredByPersonChange={(next) =>
            setQuery({
              partials:
                Object.keys(next).length > 0 ? JSON.stringify(next) : "",
            })
          }
          exportFileStem={eventId}
          historyRange={historyRange}
        />
      )}
    </div>
  );
}
