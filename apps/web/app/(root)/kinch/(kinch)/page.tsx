import * as React from "react";
import { SearchParams } from "@/types";
import { searchParamsCache } from "../_lib/validations";
import { DataTableSkeleton } from "@/components/data-table/data-table-skeleton";
import { KinchTable } from "../_components/kinch-table";
import {
  getKinchRanks,
  getKinchRanksGenderCounts,
  getKinchRanksStateCounts,
} from "../_lib/queries";
import { getValidFilters } from "@/lib/data-table";
import { DeprecatedEventsSwitch } from "@/components/deprecated-events-switch";
import { RankingCategoryToggle } from "@/components/ranking-category-toggle";
import { eventScopeFromDeprecated } from "@/lib/official-events";
import { rankingCategoryFromParam } from "@/lib/search-params";

interface PageProps {
  searchParams: Promise<SearchParams>;
}

export default async function Page(props: PageProps) {
  const searchParams = await props.searchParams;
  const search = searchParamsCache.parse(searchParams);

  const validFilters = getValidFilters(search.filters);
  const scope = eventScopeFromDeprecated(search.deprecated);
  const category = rankingCategoryFromParam(search.ranking);
  const female = category === "female";

  const promises = Promise.all([
    getKinchRanks({
      ...search,
      // The gender filter doesn't apply to the women-only ranking.
      gender: female ? [] : search.gender,
      filters: validFilters,
    }),
    getKinchRanksStateCounts(scope, category),
    getKinchRanksGenderCounts(scope, category),
  ]);

  return (
    <>
      <RankingCategoryToggle />
      {female ? (
        <p className="text-sm text-muted-foreground">
          Clasificación femenil: solo competidoras, y cada evento se mide contra
          el récord nacional femenil (FNR) en lugar del NR.
        </p>
      ) : null}
      <DeprecatedEventsSwitch />
      <React.Suspense
        fallback={
          <DataTableSkeleton
            columnCount={7}
            filterCount={2}
            cellWidths={[
              "10rem",
              "30rem",
              "10rem",
              "10rem",
              "6rem",
              "6rem",
              "6rem",
            ]}
            shrinkZero
          />
        }
      >
        <KinchTable promises={promises} scope={scope} female={female} />
      </React.Suspense>
    </>
  );
}
