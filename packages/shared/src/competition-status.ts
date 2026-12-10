/**
 * Same date-window as the competitions list / live hub: started and not
 * past the calendar day after end_date.
 */
export function isCompetitionDateInProgress(
  startDate: string,
  endDate: string,
  now: Date = new Date(),
): boolean {
  const start = Date.parse(`${startDate}T00:00:00.000Z`);
  const endExclusive = Date.parse(`${endDate}T00:00:00.000Z`);
  if (Number.isNaN(start) || Number.isNaN(endExclusive)) return false;
  const endMs = endExclusive + 24 * 60 * 60 * 1000;
  const t = now.getTime();
  return t >= start && t < endMs;
}

/**
 * True once a competition is safely over: two calendar days after `end_date`
 * (UTC), which covers every timezone and late score corrections. Unknown or
 * invalid dates are never "finished".
 */
export function isCompetitionFinished(
  endDate: string | null | undefined,
  now: Date = new Date(),
): boolean {
  if (!endDate) return false;
  const end = Date.parse(`${endDate}T00:00:00.000Z`);
  if (Number.isNaN(end)) return false;
  return now.getTime() >= end + 2 * 24 * 60 * 60 * 1000;
}
