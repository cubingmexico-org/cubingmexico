"use client";

import * as React from "react";
import { type ColumnDef } from "@tanstack/react-table";
import { DataTableColumnHeader } from "@/components/data-table/data-table-column-header";
import { formatAttemptValue, formatTime, formatTime333mbf } from "@/lib/utils";
import { RankSingle } from "../_types";
import { cn } from "@workspace/ui/lib/utils";
import Link from "next/link";
import { StateLabel } from "@workspace/shared/components/state-flag";
import type { EventId } from "@/types/wca";
import type { RankDeltaMap } from "@/lib/odds-queries";
import { RankChangeBadge } from "@/components/charts/RankChangeBadge";

interface GetColumnsProps {
  stateCounts: Record<string, number>;
  genderCounts: Record<string, number>;
  eventId: EventId;
  rankType: "single" | "average";
  rankDeltas?: RankDeltaMap;
}

export function getColumns({
  stateCounts,
  genderCounts,
  eventId,
  rankType,
  rankDeltas,
}: GetColumnsProps): ColumnDef<RankSingle>[] {
  return [
    {
      accessorKey: "countryRank",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="NR" />
      ),
      cell: ({ row }) => {
        const rank = Number(row.getValue("countryRank"));
        const personId = row.original.personId;
        const femaleCountryRank = row.original.femaleCountryRank;
        const hasDelta =
          rankDeltas?.hasHistory === true && personId in rankDeltas.national;
        return (
          <div className="flex items-center gap-2">
            <span
              className={cn(
                "font-display text-lg font-bold tabular-nums tracking-wide",
                rank <= 3 ? "text-brand" : "text-foreground",
              )}
            >
              {row.getValue("countryRank")}
            </span>
            {femaleCountryRank != null && (
              <span
                title="Ranking nacional femenil (no oficial)"
                className={cn(
                  "rounded-sm px-1 py-0.5 text-[0.6875rem] leading-none tabular-nums",
                  femaleCountryRank === 1
                    ? "border border-green-600/35 bg-green-500/10 font-medium text-green-700 dark:border-green-400/35 dark:text-green-400"
                    : "text-muted-foreground",
                )}
              >
                FNR #{femaleCountryRank}
              </span>
            )}
            {hasDelta && (
              <RankChangeBadge
                change={rankDeltas.national[personId]}
                isNew={rankDeltas.national[personId] === null}
              />
            )}
          </div>
        );
      },
      enableHiding: false,
      size: 20,
    },
    {
      id: "stateRank",
      accessorKey: "stateRank",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="SR" />
      ),
      cell: ({ row }) => {
        const femaleStateRank = row.original.femaleStateRank;
        return (
          <div className="flex items-center gap-2">
            <span className="font-display text-lg font-semibold tabular-nums tracking-wide text-muted-foreground">
              {row.getValue("stateRank")}
            </span>
            {femaleStateRank != null && (
              <span
                title="Ranking estatal femenil (no oficial)"
                className={cn(
                  "rounded-sm px-1 py-0.5 text-[0.6875rem] leading-none tabular-nums",
                  femaleStateRank === 1
                    ? "border border-violet-600/35 bg-violet-500/10 font-medium text-violet-700 dark:border-violet-400/35 dark:text-violet-400"
                    : "text-muted-foreground",
                )}
              >
                FSR #{femaleStateRank}
              </span>
            )}
          </div>
        );
      },
      enableHiding: false,
      size: 20,
    },
    {
      id: "name",
      accessorKey: "name",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Nombre" />
      ),
      cell: ({ row }) => {
        const personId = row.original.personId;
        return (
          <div className="flex space-x-2 whitespace-nowrap">
            <Link
              prefetch={false}
              className="text-link hover:text-link/80"
              href={`/persons/${personId}`}
            >
              {row.getValue("name")}
            </Link>
          </div>
        );
      },
      meta: {
        label: "Nombre",
        variant: "text",
        placeholder: "Buscar por nombre...",
      },
      enableColumnFilter: true,
      enableHiding: false,
    },
    {
      accessorKey: "best",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Resultado" />
      ),
      cell: ({ row }) => {
        if (eventId === "333fm") {
          return (
            <div className="flex space-x-2 font-mono tabular-nums">
              {formatAttemptValue(
                eventId,
                Number(row.getValue("best")),
                rankType === "average" ? "average" : "single",
              )}
            </div>
          );
        }

        if (eventId === "333mbf") {
          return (
            <div className="flex space-x-2 font-mono tabular-nums">
              {formatTime333mbf(row.getValue("best"))}
            </div>
          );
        }

        return (
          <div className="flex space-x-2 font-mono tabular-nums">
            {formatTime(row.getValue("best"))}
          </div>
        );
      },
      enableHiding: false,
    },
    {
      id: "state",
      accessorKey: "state",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Estado" />
      ),
      cell: ({ row }) => {
        const stateName = row.getValue("state") as string | null;
        return (
          <div className="flex space-x-2">
            <StateLabel
              stateName={stateName}
              nameClassName={cn(
                stateName === null ? "text-muted-foreground" : "font-medium",
                "max-w-125 truncate",
              )}
            />
          </div>
        );
      },
      meta: {
        label: "Estado",
        variant: "multiSelect",
        options: Object.keys(stateCounts).map((name) => ({
          label: name,
          value: name,
          count: stateCounts[name],
        })),
      },
      enableColumnFilter: true,
      enableHiding: false,
    },
    {
      id: "gender",
      accessorKey: "gender",
      meta: {
        label: "Género",
        variant: "multiSelect",
        options: Object.keys(genderCounts).map((name) => ({
          label:
            name === "m" ? "Masculino" : name === "f" ? "Femenino" : "Otro",
          value: name,
          count: genderCounts[name],
        })),
      },
      enableColumnFilter: true,
    },
  ];
}
