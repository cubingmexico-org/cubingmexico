export function formatDate(
  date: Date | string | number | undefined,
  opts: Intl.DateTimeFormatOptions = {},
) {
  if (!date) return "";

  try {
    return new Intl.DateTimeFormat("es-MX", {
      month: opts.month ?? "long",
      day: opts.day ?? "numeric",
      year: opts.year ?? "numeric",
      timeZone: opts.timeZone ?? "UTC",
      ...opts,
    }).format(new Date(date));
  } catch {
    return "";
  }
}

/**
 * Build a city/state line without duplicating state when city already includes it.
 *
 * WCA `cityName` is often `"Tepic, Nayarit"` while `stateName` is `"Nayarit"`,
 * or city and state match (`"Ciudad de México"`).
 */
export function formatCityState(
  cityName: string | null | undefined,
  stateName: string | null | undefined,
): string {
  const city = cityName?.trim() ?? "";
  const state = stateName?.trim() ?? "";
  if (!city && !state) return "";
  if (!state) return city;
  if (!city) return state;

  const cityKey = city.toLocaleLowerCase("es");
  const stateKey = state.toLocaleLowerCase("es");

  if (cityKey === stateKey) return city;
  if (cityKey.endsWith(`, ${stateKey}`)) return city;
  if (city.includes(",")) {
    const afterComma = city.slice(city.lastIndexOf(",") + 1).trim();
    if (afterComma.toLocaleLowerCase("es") === stateKey) return city;
  }

  return `${city}, ${state}`;
}

/** Date range such as "12 - 14 dic 2026" (single date when both ends match). */
export function formatDateRange(
  startDate: Date | string | number,
  endDate: Date | string | number,
  opts: Intl.DateTimeFormatOptions = {},
) {
  const start = new Date(startDate);
  const end = new Date(endDate);

  const formatter = new Intl.DateTimeFormat("es-MX", {
    month: opts.month ?? "short",
    day: opts.day ?? "numeric",
    year: opts.year ?? "numeric",
    timeZone: opts.timeZone ?? "UTC",
    ...opts,
  });

  if (start.getTime() === end.getTime()) {
    return formatter.format(start);
  }

  const sameMonth =
    start.getMonth() === end.getMonth() &&
    start.getFullYear() === end.getFullYear();
  const dayFormatter = new Intl.DateTimeFormat("es-MX", {
    day: "numeric",
    timeZone: "UTC",
  });
  const monthYearFormatter = new Intl.DateTimeFormat("es-MX", {
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });

  if (sameMonth) {
    const startDay = dayFormatter.format(start);
    const endDay = dayFormatter.format(end);
    const monthYear = monthYearFormatter.format(start);
    return `${startDay} - ${endDay} ${monthYear}`;
  } else {
    const startDayMonth = new Intl.DateTimeFormat("es-MX", {
      day: "numeric",
      month: "short",
      timeZone: "UTC",
    }).format(start);
    const endDayMonth = new Intl.DateTimeFormat("es-MX", {
      day: "numeric",
      month: "short",
      timeZone: "UTC",
    }).format(end);
    const year = new Intl.DateTimeFormat("es-MX", {
      year: "numeric",
      timeZone: "UTC",
    }).format(end);
    return `${startDayMonth} - ${endDayMonth} ${year}`;
  }
}
