export function formatTime(centiseconds: number): string {
  if (centiseconds === -1) {
    return "DNF";
  }
  if (centiseconds === -2) {
    return "DNS";
  }
  const seconds = centiseconds / 100;
  if (seconds < 60) {
    return seconds.toFixed(2);
  }

  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = (seconds % 60).toFixed(2).padStart(5, "0");
  return `${minutes}:${remainingSeconds}`;
}

export type MultiBlindResult = {
  solved: number;
  attempted: number;
  missed: number;
  /** solved - missed (higher is better). */
  points: number;
  /** Seconds; 99999 means unknown. */
  timeInSeconds: number;
};

/**
 * Decode WCA multi-blind encoded values.
 *
 * Old: 1SSAATTTTT — solved = 99 - SS, attempted = AA, time = TTTTT
 * New: 0DDTTTTTMM — points = 99 - DD, time = TTTTT, missed = MM
 */
export function decodeMultiBlind(value: number): MultiBlindResult | null {
  if (value <= 0) {
    return null;
  }

  const valueStr = value.toString();

  // Old format: 1SSAATTTTT (10 digits, leading 1)
  if (valueStr.length === 10 && valueStr.startsWith("1")) {
    const ss = parseInt(valueStr.slice(1, 3), 10);
    const aa = parseInt(valueStr.slice(3, 5), 10);
    const ttttt = parseInt(valueStr.slice(5, 10), 10);

    if ([ss, aa, ttttt].some((n) => Number.isNaN(n))) {
      return null;
    }

    const solved = 99 - ss;
    const attempted = aa;
    const missed = attempted - solved;

    return {
      solved,
      attempted,
      missed,
      points: solved - missed,
      timeInSeconds: ttttt,
    };
  }

  // New format: 0DDTTTTTMM (pad to 9 digits)
  const padded = valueStr.padStart(9, "0");
  const dd = parseInt(padded.slice(0, 2), 10);
  const ttttt = parseInt(padded.slice(2, 7), 10);
  const mm = parseInt(padded.slice(7, 9), 10);

  if ([dd, ttttt, mm].some((n) => Number.isNaN(n))) {
    return null;
  }

  const points = 99 - dd;
  const missed = mm;
  const solved = points + missed;
  const attempted = solved + missed;

  return {
    solved,
    attempted,
    missed,
    points,
    timeInSeconds: ttttt,
  };
}

/** Encode a multi-blind result in the new WCA format (0DDTTTTTMM). */
export function encodeMultiBlind({
  solved,
  attempted,
  timeInSeconds,
}: {
  solved: number;
  attempted: number;
  timeInSeconds: number;
}): number {
  const missed = attempted - solved;
  const points = solved - missed;
  return (99 - points) * 10_000_000 + timeInSeconds * 100 + missed;
}

export function formatTime333mbf(value: number): string {
  if (value === -1) {
    return "DNF";
  }
  if (value === -2) {
    return "DNS";
  }

  const decoded = decodeMultiBlind(value);
  if (!decoded) {
    return "DNF";
  }

  const { solved, attempted, timeInSeconds } = decoded;
  if (timeInSeconds === 99999) {
    return `${solved}/${attempted}`;
  }

  const minutes = Math.floor(timeInSeconds / 60);
  const seconds = timeInSeconds % 60;
  return `${solved}/${attempted} ${minutes}:${seconds < 10 ? "0" : ""}${seconds}`;
}

export function roundTypeLabel(
  id?: string | null,
  options?: { dual?: boolean | null },
) {
  if (!id) return "";
  let label: string;
  switch (id) {
    case "0":
    case "h":
      label = "Ronda clasificatoria";
      break;
    case "1":
    case "d":
      label = "Primera ronda";
      break;
    case "2":
    case "e":
      label = "Segunda ronda";
      break;
    case "3":
    case "g":
      label = "Semi Final";
      break;
    case "b":
      label = "B Final";
      break;
    case "c":
    case "f":
      label = "Final";
      break;
    default:
      label = id;
  }
  return options?.dual ? `${label} (Dual)` : label;
}

/** WCA-style place: `pos (globalPos)` for Dual rounds, otherwise `pos`. */
export function formatResultPlace(
  pos?: number | null,
  globalPos?: number | null,
  isDual?: boolean | null,
): string {
  if (pos == null) return "—";
  if (isDual && globalPos != null) {
    return `${pos} (${globalPos})`;
  }
  return String(pos);
}

/**
 * Live results place. WCA shows `local (global)` for Dual rounds; when the
 * linked flag is unknown, differing ranks are treated as Dual.
 */
export function formatLiveResultPlace(
  localPos?: number | null,
  globalPos?: number | null,
  isLinked?: boolean | null,
): string {
  if (
    localPos != null &&
    globalPos != null &&
    (isLinked || localPos !== globalPos)
  ) {
    return `${localPos} (${globalPos})`;
  }
  const pos = localPos ?? globalPos;
  return pos == null ? "—" : String(pos);
}

export type ResultValueType = "single" | "average";

export function formatAttemptValue(
  eventId: string,
  value: number,
  resultType: ResultValueType = "single",
): string | null {
  if (value === 0) {
    return null;
  }

  if (eventId === "333mbf") {
    return formatTime333mbf(value);
  }

  if (eventId === "333fm") {
    if (value === -1) return "DNF";
    if (value === -2) return "DNS";
    // WCA stores FMC means as moves × 100 (e.g. 2450 → 24.50)
    if (resultType === "average") {
      return (value / 100).toFixed(2);
    }
    return `${value}`;
  }

  return formatTime(value);
}

/** Average of 5 and mean of 3 rank by average; every other format by single. */
export function ranksByAverage(formatId: string | null | undefined): boolean {
  return formatId === "a" || formatId === "m";
}

/** The value a round is ranked by for this format. */
export function rankingValue(
  formatId: string | null | undefined,
  best: number,
  average: number,
): number {
  return ranksByAverage(formatId) ? average : best;
}

function compareSolveValues(a: number, b: number): number {
  const aValid = a > 0;
  const bValid = b > 0;
  if (aValid !== bValid) return aValid ? -1 : 1;
  if (!aValid) return 0;
  return a - b;
}

/**
 * Orders two results the way WCA ranks a round: the format's ranking value
 * first (DNF/DNS last), then the best single for average formats.
 * Returns 0 for a true tie.
 */
export function compareRoundResults(
  formatId: string | null | undefined,
  a: { best: number; average: number },
  b: { best: number; average: number },
): number {
  const primary = compareSolveValues(
    rankingValue(formatId, a.best, a.average),
    rankingValue(formatId, b.best, b.average),
  );
  if (primary !== 0 || !ranksByAverage(formatId)) return primary;
  return compareSolveValues(a.best, b.best);
}

export function roundRank(id?: string | null): number {
  if (!id) return 3;

  const finals = ["f", "c"];
  const second = ["2", "e"];
  const first = ["1", "d"];

  if (finals.includes(id)) return 0;
  if (second.includes(id)) return 1;
  if (first.includes(id)) return 2;

  return 3;
}
