/** Class names for the total (overall) Kinch cell. */
export const KINCH_TOTAL_CLASS = "font-semibold";

/**
 * Class names for a per-event Kinch ratio cell: muted by default, bold green for a
 * perfect 100 and bold red for 0. Ratios are compared at two decimals so float noise
 * such as 99.9999999 still counts as 100.
 */
export function kinchRatioClassName(ratio: number | null | undefined): string {
  const rounded = Math.round((ratio ?? 0) * 100) / 100;
  if (rounded >= 100) return "text-green-800 dark:text-green-400 font-semibold";
  if (rounded <= 0) return "text-red-700 dark:text-red-400 font-semibold";
  return "text-muted-foreground";
}
