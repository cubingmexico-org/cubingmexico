"use client";

import { isValidPartialToken } from "@workspace/shared/odds";
import { Input } from "@workspace/ui/components/input";
import { cn } from "@workspace/ui/lib/utils";

interface AttemptInputsProps {
  competitorName: string;
  /** One value per attempt slot; "" means the slot is empty */
  attempts: ReadonlyArray<string>;
  isFmc: boolean;
  onChange: (index: number, value: string) => void;
}

/** One input per known attempt, with format validation per slot. */
export function AttemptInputs({
  competitorName,
  attempts,
  isFmc,
  onChange,
}: AttemptInputsProps) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {attempts.map((value, index) => {
        const invalid =
          value.trim() !== "" && !isValidPartialToken(value, isFmc);
        return (
          <Input
            key={index}
            aria-label={`Intento ${index + 1} de ${competitorName}`}
            aria-invalid={invalid}
            title={invalid ? "Formato no válido" : undefined}
            value={value}
            placeholder={isFmc ? "26" : "8.50"}
            onChange={(e) => onChange(index, e.target.value)}
            className={cn(
              "h-8 w-20 px-2 text-center text-xs",
              invalid && "border-destructive text-destructive",
            )}
          />
        );
      })}
    </div>
  );
}
