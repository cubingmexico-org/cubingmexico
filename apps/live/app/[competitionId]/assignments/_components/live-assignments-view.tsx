"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Search } from "lucide-react";
import { Badge } from "@workspace/ui/components/badge";
import { Card } from "@workspace/ui/components/card";
import { Input } from "@workspace/ui/components/input";
import {
  ToggleGroup,
  ToggleGroupItem,
} from "@workspace/ui/components/toggle-group";
import {
  type LiveAssignmentRow,
  type LiveAssignmentsPayload,
} from "@/lib/assignments";
import { normalizeSearchText } from "@workspace/shared/search";
import { useVisiblePoll } from "../../../_components/use-visible-poll";
import { AssignmentItem } from "./assignment-item";
import { assignmentRoleKind, groupAssignmentsByDay } from "./format";

const ROLE_FILTERS = [
  { value: "all", label: "Todos" },
  { value: "competitor", label: "Competidor" },
  { value: "judge", label: "Juez" },
  { value: "scrambler", label: "Mezclador" },
  { value: "runner", label: "Corredor" },
] as const;

type RoleFilter = (typeof ROLE_FILTERS)[number]["value"];

type PersonGroup = {
  wcaUserId: number;
  personName: string;
  wcaId: string | null;
  registrantId: number | null;
  rows: LiveAssignmentRow[];
};

export function LiveAssignmentsView({
  competitionId,
  initial,
}: {
  competitionId: string;
  initial: LiveAssignmentsPayload;
}) {
  const [data, setData] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState<RoleFilter>("all");

  useEffect(() => {
    setData(initial);
    setError(null);
  }, [initial]);

  const poll = useCallback(async () => {
    try {
      const response = await fetch(
        `/api/live/${encodeURIComponent(competitionId)}/assignments`,
      );
      if (!response.ok) {
        setError("No se pudieron actualizar las asignaciones.");
        return;
      }
      const json = (await response.json()) as {
        success: boolean;
        data?: LiveAssignmentsPayload;
      };
      if (json.success && json.data) {
        setData(json.data);
        setError(null);
      }
    } catch {
      setError("No se pudieron actualizar las asignaciones.");
    }
  }, [competitionId]);

  useVisiblePoll(poll);

  const absentUserIds = useMemo(
    () => new Set(data.absentUserIds ?? []),
    [data.absentUserIds],
  );

  const groups = useMemo<PersonGroup[]>(() => {
    const normalizedQuery = normalizeSearchText(searchQuery.trim());

    const byPerson = new Map<number, PersonGroup>();
    for (const row of data.rows) {
      if (
        roleFilter !== "all" &&
        assignmentRoleKind(row.assignmentCode) !== roleFilter
      ) {
        continue;
      }
      if (normalizedQuery) {
        const matches =
          normalizeSearchText(row.personName).includes(normalizedQuery) ||
          normalizeSearchText(row.wcaId).includes(normalizedQuery) ||
          normalizeSearchText(row.activityName).includes(normalizedQuery) ||
          normalizeSearchText(row.activityCode).includes(normalizedQuery);
        if (!matches) continue;
      }
      const existing = byPerson.get(row.wcaUserId);
      if (existing) {
        existing.rows.push(row);
      } else {
        byPerson.set(row.wcaUserId, {
          wcaUserId: row.wcaUserId,
          personName: row.personName,
          wcaId: row.wcaId,
          registrantId: row.registrantId,
          rows: [row],
        });
      }
    }

    return [...byPerson.values()].sort((a, b) =>
      a.personName.localeCompare(b.personName, "es"),
    );
  }, [data.rows, searchQuery, roleFilter]);

  const totalPeople = useMemo(
    () => new Set(data.rows.map((row) => row.wcaUserId)).size,
    [data.rows],
  );

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h2 className="text-lg font-semibold">Asignaciones</h2>
        <p className="text-sm text-muted-foreground">
          Vista general de grupos, roles de staff y estaciones de todos los
          competidores.
        </p>
      </div>

      {error ? (
        <p className="text-sm text-amber-700 dark:text-amber-400">{error}</p>
      ) : null}

      {data.rows.length === 0 ? (
        <p className="text-muted-foreground">
          Aún no hay asignaciones publicadas en el WCIF de esta competencia.
        </p>
      ) : (
        <>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative w-full max-w-md">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
                placeholder="Buscar por nombre, WCA ID o actividad…"
                aria-label="Buscar asignaciones"
                className="pl-9"
              />
            </div>
            <ToggleGroup
              type="single"
              variant="outline"
              size="sm"
              value={roleFilter}
              onValueChange={(value) =>
                setRoleFilter((value || "all") as RoleFilter)
              }
              aria-label="Filtrar por rol"
              className="flex-wrap"
            >
              {ROLE_FILTERS.map((filter) => (
                <ToggleGroupItem
                  key={filter.value}
                  value={filter.value}
                  className="px-3"
                >
                  {filter.label}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
          </div>

          <p className="text-sm text-muted-foreground">
            {groups.length === totalPeople
              ? `${totalPeople} personas con asignaciones`
              : `${groups.length} de ${totalPeople} personas`}
          </p>

          {groups.length === 0 ? (
            <p className="text-center text-muted-foreground">
              Sin coincidencias.
            </p>
          ) : (
            <div className="grid gap-4 lg:grid-cols-2">
              {groups.map((group) => {
                const personKey =
                  group.wcaId ||
                  (group.registrantId != null
                    ? `r-${group.registrantId}`
                    : null);
                const days = groupAssignmentsByDay(group.rows);
                return (
                  <Card
                    key={group.wcaUserId}
                    className="gap-3 py-4 shadow-none"
                  >
                    <div className="flex items-start justify-between gap-3 px-4">
                      <div className="min-w-0">
                        {personKey ? (
                          <Link
                            href={`/${competitionId}/competitors/${encodeURIComponent(personKey)}`}
                            prefetch={false}
                            className="font-semibold leading-snug hover:underline"
                          >
                            {group.personName}
                          </Link>
                        ) : (
                          <span className="font-semibold leading-snug">
                            {group.personName}
                          </span>
                        )}
                        {group.wcaId ? (
                          <div className="font-mono text-xs text-muted-foreground">
                            {group.wcaId}
                          </div>
                        ) : null}
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        {absentUserIds.has(group.wcaUserId) ? (
                          <Badge variant="destructive">Ausente</Badge>
                        ) : null}
                        <Badge variant="secondary" className="tabular-nums">
                          {group.rows.length}
                        </Badge>
                      </div>
                    </div>

                    <div className="space-y-2 px-2">
                      {days.map((day) => (
                        <div key={day.key} className="space-y-1.5">
                          {days.length > 1 ? (
                            <p className="px-2 pt-1 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                              {day.label}
                            </p>
                          ) : null}
                          {day.rows.map((row) => (
                            <AssignmentItem
                              key={`${row.activityId}-${row.assignmentCode}`}
                              row={row}
                            />
                          ))}
                        </div>
                      ))}
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </>
      )}
    </div>
  );
}
