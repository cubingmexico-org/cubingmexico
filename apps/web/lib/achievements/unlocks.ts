import { MILESTONE_THRESHOLDS, type AchievementUnlock } from "./types";

/** Emit milestone unlocks when a chronological event stream crosses thresholds. */
export function unlockMilestonesFromDates(args: {
  datesAsc: string[];
  idFor: (threshold: number) => string;
  labelFor: (threshold: number) => string;
  category?: AchievementUnlock["category"];
  /** Skip threshold 1 when a dedicated "first" achievement already covers it. */
  skipThresholds?: ReadonlySet<number>;
}): AchievementUnlock[] {
  const {
    datesAsc,
    idFor,
    labelFor,
    category = "milestone",
    skipThresholds,
  } = args;
  const unlocks: AchievementUnlock[] = [];

  for (const threshold of MILESTONE_THRESHOLDS) {
    if (datesAsc.length < threshold) break;
    if (skipThresholds?.has(threshold)) continue;
    unlocks.push({
      id: idFor(threshold),
      category,
      label: labelFor(threshold),
      unlockedAt: datesAsc[threshold - 1] ?? null,
      meta: { count: threshold },
    });
  }

  return unlocks;
}

export function toIsoDate(
  value: Date | string | null | undefined,
): string | null {
  if (value == null) return null;
  if (typeof value === "string") {
    const day = value.slice(0, 10);
    return /^\d{4}-\d{2}-\d{2}$/.test(day) ? day : value;
  }
  return value.toISOString().slice(0, 10);
}

export function yearOfIsoDate(iso: string | null): number | null {
  if (!iso) return null;
  const y = Number(iso.slice(0, 4));
  return Number.isFinite(y) ? y : null;
}

export function filterUnlocksByYear(
  unlocks: AchievementUnlock[],
  year: number,
): AchievementUnlock[] {
  return unlocks.filter((u) => yearOfIsoDate(u.unlockedAt) === year);
}

export function sortUnlocks(unlocks: AchievementUnlock[]): AchievementUnlock[] {
  const categoryOrder: Record<AchievementUnlock["category"], number> = {
    first: 0,
    role: 1,
    milestone: 2,
    return: 3,
  };
  return [...unlocks].sort((a, b) => {
    const da = a.unlockedAt ?? "9999-99-99";
    const db = b.unlockedAt ?? "9999-99-99";
    if (da !== db) return da.localeCompare(db);
    return categoryOrder[a.category] - categoryOrder[b.category];
  });
}
