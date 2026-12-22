"use client";

import * as React from "react";
import { useDataTable } from "@/hooks/use-data-table";
import { DataTable } from "@/components/data-table/data-table";
import { DataTableToolbar } from "@/components/data-table/data-table-toolbar";
import type {
  getKinchRanks,
  getKinchRanksGenderCounts,
  getKinchRanksStateCounts,
} from "../_lib/queries";
import { getColumns } from "./kinch-table-columns";
import type { EventScope } from "@/lib/constants";

interface KinchTableProps {
  promises: Promise<
    [
      Awaited<ReturnType<typeof getKinchRanks>>,
      Awaited<ReturnType<typeof getKinchRanksStateCounts>>,
      Awaited<ReturnType<typeof getKinchRanksGenderCounts>>,
    ]
  >;
  scope: EventScope;
  /** Women-only ranking: the gender filter would be redundant. */
  female?: boolean;
}

export function KinchTable({ promises, scope, female }: KinchTableProps) {
  const [{ data, pageCount }, stateCounts, genderCounts] = React.use(promises);

  const columns = React.useMemo(() => {
    const all = getColumns({
      stateCounts,
      genderCounts,
      scope,
    });
    return female ? all.filter((column) => column.id !== "gender") : all;
  }, [stateCounts, genderCounts, scope, female]);

  const { table } = useDataTable({
    data,
    columns,
    pageCount,
    initialState: {
      sorting: [{ id: "rank", desc: false }],
      columnVisibility: {
        gender: false,
        state: false,
      },
    },
    getRowId: (originalRow) => originalRow.personId,
    shallow: false,
    clearOnDefault: true,
    enableRowSelection: false,
  });

  return (
    <DataTable table={table}>
      <DataTableToolbar table={table} />
    </DataTable>
  );
}
