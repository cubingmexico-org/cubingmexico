"use client";

import { useCallback, useEffect, useState } from "react";
import { OddsSimulatorPanel } from "@/components/odds/OddsSimulatorPanel";
import type { HistoricalCompetitorSolves } from "@workspace/shared/odds";
import { Button } from "@workspace/ui/components/button";
import { Input } from "@workspace/ui/components/input";
import { Label } from "@workspace/ui/components/label";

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

interface SimuladorClientProps {
  initialEventId: string;
  initialIds: string[];
}

export function SimuladorClient({
  initialEventId,
  initialIds,
}: SimuladorClientProps) {
  const [eventId, setEventId] = useState(initialEventId);
  const [wcaIdInput, setWcaIdInput] = useState("");
  const [wcaIds, setWcaIds] = useState<string[]>(initialIds);
  const [competitors, setCompetitors] = useState<HistoricalCompetitorSolves[]>(
    [],
  );
  const [loading, setLoading] = useState(false);

  const loadCompetitors = useCallback(async (ids: string[], ev: string) => {
    if (ids.length === 0) {
      setCompetitors([]);
      return;
    }
    setLoading(true);
    try {
      const res = await fetch(
        `/api/odds/solves?eventId=${encodeURIComponent(ev)}&ids=${encodeURIComponent(ids.join(","))}&months=24`,
      );
      if (res.ok) {
        const data = (await res.json()) as {
          competitors: HistoricalCompetitorSolves[];
        };
        setCompetitors(data.competitors);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadCompetitors(wcaIds, eventId);
  }, [wcaIds, eventId, loadCompetitors]);

  const handleAddId = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = wcaIdInput
      .split(/[,\s]+/)
      .map((s) => s.trim().toUpperCase())
      .filter((s) => /^[0-9]{4}[A-Z]{4}[0-9]{2}$/.test(s));
    if (cleaned.length === 0) return;
    setWcaIds((prev) =>
      Array.from(new Set([...prev, ...cleaned])).slice(0, 32),
    );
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
          <select
            id="sim-event"
            value={eventId}
            onChange={(e) => setEventId(e.target.value)}
            className="h-9 rounded-md border bg-background px-3 text-sm"
          >
            {COMMON_EVENTS.map((ev) => (
              <option key={ev.id} value={ev.id}>
                {ev.label}
              </option>
            ))}
          </select>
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
            <span
              key={id}
              className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium"
            >
              {id}
              <button
                type="button"
                onClick={() =>
                  setWcaIds((prev) => prev.filter((item) => item !== id))
                }
                className="text-muted-foreground hover:text-foreground"
                aria-label={`Quitar ${id}`}
              >
                ×
              </button>
            </span>
          ))}
        </div>
      )}

      {loading ? (
        <p className="text-sm text-muted-foreground">
          Cargando historial de resoluciones...
        </p>
      ) : (
        <OddsSimulatorPanel
          eventId={eventId}
          competitors={competitors}
          allowPartialSolves
          showHistoryTrend
        />
      )}
    </div>
  );
}
