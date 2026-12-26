const FULL_TURN = 360;

export function wheelSliceAngle(count: number): number {
  if (!Number.isInteger(count) || count <= 0) {
    throw new Error("Cannot build a wheel with no slices");
  }
  return FULL_TURN / count;
}

/** Degrees clockwise from the top pointer to the center of a slice. */
export function wheelSliceCenter(index: number, count: number): number {
  return (index + 0.5) * wheelSliceAngle(count);
}

function normalizeDegrees(degrees: number): number {
  return ((degrees % FULL_TURN) + FULL_TURN) % FULL_TURN;
}

/** Slice currently under the top pointer after `rotationDeg` clockwise. */
export function wheelIndexAtPointer(
  rotationDeg: number,
  count: number,
): number {
  if (!Number.isInteger(count) || count <= 0) return 0;
  const fromTop = normalizeDegrees(-rotationDeg);
  return Math.min(count - 1, Math.floor(fromTop / wheelSliceAngle(count)));
}

/**
 * Next clockwise rotation that lands `winnerIndex` under the pointer after
 * `extraTurns` full spins.
 */
export function nextWheelRotation(
  currentRotation: number,
  winnerIndex: number,
  count: number,
  extraTurns: number,
): number {
  const landing = normalizeDegrees(-wheelSliceCenter(winnerIndex, count));
  const current = normalizeDegrees(currentRotation);
  let delta = landing - current;
  if (delta <= 0) delta += FULL_TURN;
  return currentRotation + extraTurns * FULL_TURN + delta;
}

export function truncateWheelLabel(name: string, maxChars: number): string {
  const trimmed = name.trim();
  if (trimmed.length <= maxChars) return trimmed;
  return `${trimmed.slice(0, Math.max(1, maxChars - 1)).trimEnd()}…`;
}

/** Names stay readable up to this many slices; denser wheels show registrant IDs. */
export const WHEEL_LABEL_LIMIT = 40;

export const WHEEL_WINNER_COLOR = "#9a002b";

export const WHEEL_SLICE_COLORS = [
  "#1d4e89",
  "#9a3412",
  "#166534",
  "#6b21a8",
  "#0f766e",
  "#854d0e",
] as const;

export function wheelShowsLabels(count: number): boolean {
  return count > 0 && count <= WHEEL_LABEL_LIMIT;
}

export function wheelSliceFill(
  index: number,
  count: number,
  isWinner: boolean,
): string {
  if (isWinner) return WHEEL_WINNER_COLOR;
  const palette = WHEEL_SLICE_COLORS;
  let colorIndex = index % palette.length;
  if (index === count - 1 && count > 1 && palette[colorIndex] === palette[0]) {
    colorIndex = 1 % palette.length;
  }
  return palette[colorIndex]!;
}

function wheelLabelMaxChars(count: number): number {
  if (count <= 8) return 14;
  if (count <= 16) return 11;
  if (count <= 24) return 9;
  return 7;
}

/** Short on-slice name: first name, plus last initial when it fits. */
export function wheelSliceLabel(name: string, count: number): string {
  const maxChars = wheelLabelMaxChars(count);
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const first = parts[0] ?? name.trim();
  const last = parts.length > 1 ? parts[parts.length - 1] : undefined;
  const withInitial = last ? `${first} ${last[0]}.` : first;
  const chosen = withInitial.length <= maxChars ? withInitial : first;
  return truncateWheelLabel(chosen, maxChars);
}

/** Name on roomy wheels; `#registrantId` once names no longer fit. */
export function wheelSliceText(
  person: { name: string; registrantId: number | null },
  count: number,
): string | null {
  if (wheelShowsLabels(count)) return wheelSliceLabel(person.name, count);
  if (person.registrantId == null) return null;
  return `#${person.registrantId}`;
}
