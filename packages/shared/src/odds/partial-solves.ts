/**
 * Parsing for the partial (already-known) attempts a user types into the odds
 * simulator. Output uses the same encoding as the simulation engine:
 * - timed events: centiseconds
 * - FMC: move counts
 * - DNF / DNS: -1
 */

export const PARTIAL_DNF = -1;
/** Upper bound for a single FMC attempt (WCA cap is 80 moves). */
const FMC_MAX_MOVES = 80;
/** Upper bound for a timed attempt: 1 hour. */
const MAX_TIMED_CENTISECONDS = 360_000;

const TIMED_RE = /^(?:(\d+):)?(\d+)(?:[.,](\d{1,2}))?$/;
const FMC_RE = /^\d{1,2}$/;

/** Normalizes one typed token: trims and uppercases it. */
export function normalizePartialToken(token: string): string {
  return token.trim().toUpperCase();
}

/**
 * Parses a single attempt.
 *
 * Returns `null` for an empty token (slot not filled), `PARTIAL_DNF` for DNF or
 * DNS, a positive value in engine units for a valid attempt, and `"invalid"`
 * when the text cannot be read.
 */
export function parsePartialToken(
  token: string,
  isFmc: boolean,
): number | null | "invalid" {
  const text = normalizePartialToken(token);
  if (text === "") return null;
  if (text === "DNF" || text === "DNS") return PARTIAL_DNF;

  if (isFmc) {
    if (!FMC_RE.test(text)) return "invalid";
    const moves = Number(text);
    return moves >= 1 && moves <= FMC_MAX_MOVES ? moves : "invalid";
  }

  const match = TIMED_RE.exec(text);
  if (!match) return "invalid";

  const [, minutesRaw, secondsRaw, fractionRaw] = match;
  const minutes = minutesRaw === undefined ? 0 : Number(minutesRaw);
  const seconds = Number(secondsRaw);
  if (minutesRaw !== undefined && seconds >= 60) return "invalid";

  const centiseconds = fractionRaw ? Number(fractionRaw.padEnd(2, "0")) : 0;
  const total = (minutes * 60 + seconds) * 100 + centiseconds;

  return total > 0 && total <= MAX_TIMED_CENTISECONDS ? total : "invalid";
}

export function isValidPartialToken(token: string, isFmc: boolean): boolean {
  return parsePartialToken(token, isFmc) !== "invalid";
}

export interface ParsedPartialSolves {
  /** Parsed attempts in engine units, empty slots skipped */
  values: number[];
  /** Zero-based slot indexes that could not be read */
  invalidIndexes: number[];
}

/**
 * Parses a list of attempt tokens (one per slot). Empty slots are skipped;
 * unreadable slots are reported by index so the UI can flag them.
 */
export function parsePartialSolves(
  tokens: ReadonlyArray<string>,
  isFmc: boolean,
): ParsedPartialSolves {
  const values: number[] = [];
  const invalidIndexes: number[] = [];

  tokens.forEach((token, index) => {
    const parsed = parsePartialToken(token, isFmc);
    if (parsed === "invalid") {
      invalidIndexes.push(index);
    } else if (parsed !== null) {
      values.push(parsed);
    }
  });

  return { values, invalidIndexes };
}

/**
 * Splits the stored comma-separated text for one competitor into exactly
 * `slotCount` positional tokens. Empty slots are kept as "".
 */
export function splitPartialSlots(
  stored: string | undefined,
  slotCount: number,
): string[] {
  const parts = stored ? stored.split(",") : [];
  return Array.from({ length: slotCount }, (_, i) => parts[i]?.trim() ?? "");
}

/**
 * Returns a new partial-solves record with one slot replaced. Commas are
 * turned into dots so slots stay positional, and a competitor with no filled
 * slots is removed from the record.
 */
export function updatePartialSlot(
  stored: Readonly<Record<string, string>>,
  wcaId: string,
  index: number,
  value: string,
  slotCount: number,
): Record<string, string> {
  const slots = splitPartialSlots(stored[wcaId], slotCount).map((slot, i) =>
    i === index ? value.replace(/,/g, ".").trim() : slot,
  );
  const next: Record<string, string> = { ...stored };
  // Drop trailing empty slots so the stored text stays short.
  while (slots.length > 0 && slots[slots.length - 1] === "") {
    slots.pop();
  }
  if (slots.length > 0) {
    next[wcaId] = slots.join(",");
  } else {
    delete next[wcaId];
  }
  return next;
}
