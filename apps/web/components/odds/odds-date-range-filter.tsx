"use client";

import { useMemo } from "react";
import { parseAsString, useQueryStates } from "nuqs";
import { DateRangePicker } from "@/components/date-range-picker";
import { Label } from "@workspace/ui/components/label";
import { dateFromQueryValue, type OddsDateRange } from "@/lib/odds-date-range";

/**
 * Reads the odds history range from the URL (`from` / `to`, the same keys
 * `DateRangePicker` writes). Returns `YYYY-MM-DD` days, or undefined when open.
 */
export function useOddsDateRange(): OddsDateRange {
  const [params] = useQueryStates(
    {
      from: parseAsString,
      to: parseAsString,
    },
    { shallow: true },
  );

  return useMemo(
    () => ({
      startDate: dateFromQueryValue(params.from),
      endDate: dateFromQueryValue(params.to),
    }),
    [params.from, params.to],
  );
}

/** Date range picker for the solve history used by the odds simulator. */
export function OddsDateRangeFilter() {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Label className="text-sm">Usar resultados de:</Label>
      <DateRangePicker
        triggerSize="sm"
        triggerClassName="w-60"
        placeholder="Últimos 24 meses"
        align="start"
      />
    </div>
  );
}
