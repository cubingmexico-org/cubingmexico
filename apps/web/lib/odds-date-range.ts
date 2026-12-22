/**
 * Date-range helpers for the odds simulator.
 *
 * Pure module (no DB imports) so it can be used from both client components
 * and server code.
 */

const DATE_PARAM_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

export interface OddsDateRange {
  /** Inclusive start day, `YYYY-MM-DD` */
  startDate?: string;
  /** Inclusive end day, `YYYY-MM-DD` */
  endDate?: string;
}

/** Returns the value if it is a real `YYYY-MM-DD` calendar date, otherwise undefined. */
export function parseDateParam(
  value: string | null | undefined,
): string | undefined {
  if (!value || !DATE_PARAM_RE.test(value)) return undefined;
  const date = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime())) return undefined;
  // Rejects impossible days such as 2026-02-30 that Date would silently roll over.
  if (date.toISOString().slice(0, 10) !== value) return undefined;
  return value;
}

/** Local calendar day of a Date as `YYYY-MM-DD`. */
export function toDateParam(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/**
 * Converts a URL value written by `DateRangePicker` (an ISO timestamp) or a
 * plain `YYYY-MM-DD` into a `YYYY-MM-DD` day in local time.
 */
export function dateFromQueryValue(
  value: string | null | undefined,
): string | undefined {
  if (!value) return undefined;
  if (DATE_PARAM_RE.test(value)) return parseDateParam(value);
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? undefined : toDateParam(date);
}

/**
 * Inclusive UTC bounds for a date range. Either side may be open.
 * If start is after end, the two are swapped.
 */
export function dateRangeBounds(range: OddsDateRange): {
  start?: Date;
  end?: Date;
} {
  let { startDate, endDate } = range;
  if (startDate && endDate && startDate > endDate) {
    [startDate, endDate] = [endDate, startDate];
  }
  return {
    start: startDate ? new Date(`${startDate}T00:00:00.000Z`) : undefined,
    end: endDate ? new Date(`${endDate}T23:59:59.999Z`) : undefined,
  };
}
