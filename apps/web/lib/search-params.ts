import { parseAsBoolean, parseAsStringLiteral } from "nuqs/server";

/** `?deprecated=true` adds deprecated events (333ft, magic, ...) to counts and ranks. */
export const deprecatedParser = parseAsBoolean.withDefault(false);

export const STATS_WINDOWS = ["2y", "all"] as const;
export type StatsWindow = (typeof STATS_WINDOWS)[number];

/** `?window=all` switches windowed stats from the last 2 years to all-time. */
export const statsWindowParser =
  parseAsStringLiteral(STATS_WINDOWS).withDefault("2y");

export const RANKING_CATEGORIES = ["general", "femenil"] as const;
export type RankingCategoryParam = (typeof RANKING_CATEGORIES)[number];
/** Value stored in `kinch_ranks.category` / `sum_of_ranks.category`. */
export type RankingCategory = "general" | "female";

/** `?ranking=femenil` switches Kinch / SOR to the women-only ranking (vs FNR / female ranks). */
export const rankingCategoryParser =
  parseAsStringLiteral(RANKING_CATEGORIES).withDefault("general");

export function rankingCategoryFromParam(
  param: RankingCategoryParam,
): RankingCategory {
  return param === "femenil" ? "female" : "general";
}
