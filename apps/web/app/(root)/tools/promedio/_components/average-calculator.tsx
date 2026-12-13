"use client";

import { useState } from "react";
import { Button } from "@workspace/ui/components/button";
import {
  ToggleGroup,
  ToggleGroupItem,
} from "@workspace/ui/components/toggle-group";
import { cn } from "@workspace/ui/lib/utils";
import { digitsToCentiseconds } from "@/lib/digit-time";
import {
  analyzeAttempts,
  computePossibleAverages,
  computeTargetNeed,
  formatAverageValue,
  formatTargetNeed,
  type FormatKind,
} from "@/lib/possible-average";
import { DigitTimeInput } from "../../_components/digit-time-input";

type AttemptSlot = { digits: string; dnf: boolean };

function emptySlots(count: number): AttemptSlot[] {
  return Array.from({ length: count }, () => ({ digits: "", dnf: false }));
}

function ResultRow({
  label,
  value,
  emphasize,
}: {
  label: string;
  value: string;
  emphasize?: boolean;
}) {
  return (
    <div className="flex items-center justify-between rounded-md bg-muted/60 px-4 py-3">
      <span className="text-sm font-medium text-muted-foreground">{label}</span>
      <strong className={cn("tabular-nums", emphasize ? "text-xl" : "text-lg")}>
        {value}
      </strong>
    </div>
  );
}

export function AverageCalculator() {
  const [format, setFormat] = useState<FormatKind>("ao5");
  const [attempts, setAttempts] = useState<AttemptSlot[]>(() => emptySlots(5));
  const [targetDigits, setTargetDigits] = useState("");

  const count = format === "ao5" ? 5 : 3;
  const prefixCount = count - 1;

  function setFormatValue(value: FormatKind) {
    setFormat(value);
    const nextCount = value === "ao5" ? 5 : 3;
    setAttempts((prev) => {
      if (prev.length === nextCount) return prev;
      if (prev.length < nextCount) {
        return [...prev, ...emptySlots(nextCount - prev.length)];
      }
      return prev.slice(0, nextCount);
    });
  }

  function setAttemptDigits(index: number, digits: string) {
    setAttempts((prev) =>
      prev.map((slot, i) => (i === index ? { digits, dnf: false } : slot)),
    );
  }

  function toggleDnf(index: number) {
    setAttempts((prev) =>
      prev.map((slot, i) => {
        if (i !== index) return slot;
        if (slot.dnf) return { digits: "", dnf: false };
        return { digits: "", dnf: true };
      }),
    );
  }

  function reset() {
    setAttempts(emptySlots(count));
    setTargetDigits("");
  }

  const slots = attempts.slice(0, count);
  const analysis = analyzeAttempts(slots, format);
  const targetParsed = digitsToCentiseconds(targetDigits);

  const prefixAttempts =
    analysis.filled.length >= prefixCount
      ? analysis.filled.slice(0, prefixCount)
      : analysis.filled;

  const fromPrefix = computePossibleAverages(prefixAttempts, format);

  let bpaLabel = "--.--";
  let wpaLabel = "--.--";
  if (fromPrefix.status === "possible") {
    bpaLabel = formatAverageValue(fromPrefix.bpa);
    wpaLabel = formatAverageValue(fromPrefix.wpa);
  }

  const averageLabel =
    analysis.possible.status === "complete"
      ? formatAverageValue(analysis.possible.average)
      : null;

  const need =
    analysis.parseStatus === "invalid"
      ? ({ status: "invalid" } as const)
      : computeTargetNeed(
          fromPrefix.status === "possible" ? prefixAttempts : [],
          format,
          targetParsed,
        );

  return (
    <div className="mx-auto w-full max-w-md space-y-6 rounded-lg border p-6">
      <ToggleGroup
        type="single"
        variant="outline"
        value={format}
        onValueChange={(value) => {
          if (value === "ao5" || value === "mo3") {
            setFormatValue(value);
          }
        }}
        className="w-full"
      >
        <ToggleGroupItem value="ao5" className="flex-1">
          Ao5 (5 intentos)
        </ToggleGroupItem>
        <ToggleGroupItem value="mo3" className="flex-1">
          Mo3 (3 intentos)
        </ToggleGroupItem>
      </ToggleGroup>

      <div className="space-y-4">
        {slots.map((slot, index) => (
          <div key={index} className="space-y-1.5">
            <div className="flex items-end gap-2">
              <div className="min-w-0 flex-1">
                <DigitTimeInput
                  id={`attempt-${index + 1}`}
                  label={`Intento ${index + 1}`}
                  placeholder={slot.dnf ? "DNF" : `Intento ${index + 1}`}
                  digits={slot.dnf ? "" : slot.digits}
                  onDigitsChange={(value) => setAttemptDigits(index, value)}
                  disabled={slot.dnf}
                />
              </div>
              <Button
                type="button"
                variant={slot.dnf ? "default" : "outline"}
                size="sm"
                className="mb-0.5 shrink-0"
                onClick={() => toggleDnf(index)}
                aria-pressed={slot.dnf}
              >
                DNF
              </Button>
            </div>
            {index === 0 ? (
              <p className="text-xs text-muted-foreground">
                Escribe solo números (4534 es 45.34 y 23454 es 2:34.54). Deja el
                último vacío para BPA/WPA.
              </p>
            ) : null}
          </div>
        ))}

        <DigitTimeInput
          id="target"
          label="Promedio objetivo"
          placeholder="Ej. 1000 = 10.00"
          digits={targetDigits}
          onDigitsChange={setTargetDigits}
          hint="¿Qué tiempo necesitas en el último intento para ese promedio?"
        />
      </div>

      <div className="space-y-2">
        <ResultRow label="BPA" value={bpaLabel} emphasize />
        <ResultRow label="WPA" value={wpaLabel} emphasize />
        {averageLabel !== null ? (
          <ResultRow label="Promedio" value={averageLabel} />
        ) : null}
        <ResultRow label="Para el objetivo" value={formatTargetNeed(need)} />
      </div>

      <Button type="button" variant="outline" onClick={reset}>
        Restablecer
      </Button>
    </div>
  );
}
