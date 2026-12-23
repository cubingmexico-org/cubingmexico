"use client";

import { useMemo } from "react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@workspace/ui/components/select";
import { Label } from "@workspace/ui/components/label";
import type { WCIF } from "@/types/wcif";
import { spanishEventNames } from "@workspace/shared/events";

export function RoundSelector({
  wcif,
  selectedRoundId,
  onSelect,
}: {
  wcif: WCIF;
  selectedRoundId: string | null;
  onSelect: (roundId: string) => void;
}) {
  const options = useMemo(() => {
    return wcif.events.flatMap((event) =>
      event.rounds.map((round, index) => ({
        id: round.id,
        label: `${spanishEventNames[event.id] ?? event.id} — Ronda ${index + 1}${
          round.linkedRounds != null && round.linkedRounds.length > 0
            ? " (dual)"
            : ""
        }`,
      })),
    );
  }, [wcif.events]);

  if (options.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        Esta competencia no tiene rondas en el WCIF.
      </p>
    );
  }

  return (
    <div className="space-y-2 max-w-sm">
      <Label htmlFor="round-select">Ronda</Label>
      <Select value={selectedRoundId ?? undefined} onValueChange={onSelect}>
        <SelectTrigger id="round-select">
          <SelectValue placeholder="Selecciona una ronda" />
        </SelectTrigger>
        <SelectContent>
          {options.map((option) => (
            <SelectItem key={option.id} value={option.id}>
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
