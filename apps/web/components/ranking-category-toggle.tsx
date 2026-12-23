"use client";

import {
  ToggleGroup,
  ToggleGroupItem,
} from "@workspace/ui/components/toggle-group";
import { cn } from "@workspace/ui/lib/utils";
import {
  parseAsArrayOf,
  parseAsBoolean,
  parseAsInteger,
  parseAsString,
  parseAsStringLiteral,
  useQueryStates,
} from "nuqs";
import { RANKING_CATEGORIES } from "@/lib/search-params";

/** Query string for links that should keep the `deprecated` and `ranking` toggles. */
export function useRankingLinkQuery() {
  const [{ deprecated, ranking }] = useQueryStates({
    deprecated: parseAsBoolean.withDefault(false),
    ranking: parseAsStringLiteral(RANKING_CATEGORIES).withDefault("general"),
  });
  const params = new URLSearchParams();
  if (deprecated) params.set("deprecated", "true");
  if (ranking !== "general") params.set("ranking", ranking);
  const query = params.toString();
  return query ? `?${query}` : "";
}

export function RankingCategoryToggle({ className }: { className?: string }) {
  const [{ ranking }, setQueryState] = useQueryStates(
    {
      ranking: parseAsStringLiteral(RANKING_CATEGORIES).withDefault("general"),
      page: parseAsInteger.withDefault(1),
      gender: parseAsArrayOf(parseAsString).withDefault([]),
    },
    { clearOnDefault: true, shallow: false },
  );

  return (
    <div className={cn("flex flex-col gap-2", className)}>
      <span className="font-semibold text-sm">Clasificación</span>
      <ToggleGroup
        type="single"
        variant="outline"
        value={ranking}
        className="w-full sm:w-72"
      >
        {RANKING_CATEGORIES.map((value) => (
          <ToggleGroupItem
            key={value}
            className="flex-1"
            value={value}
            aria-label={value === "general" ? "General" : "Femenil"}
            onClick={() =>
              void setQueryState({ ranking: value, page: 1, gender: [] })
            }
          >
            {value === "general" ? "General" : "Femenil"}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
    </div>
  );
}
