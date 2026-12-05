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
