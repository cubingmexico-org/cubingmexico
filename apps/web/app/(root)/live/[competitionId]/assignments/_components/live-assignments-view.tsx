"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Search } from "lucide-react";
import { Badge } from "@workspace/ui/components/badge";
import { Input } from "@workspace/ui/components/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@workspace/ui/components/table";
import { cn } from "@workspace/ui/lib/utils";
import {
  liveAssignmentCodeLabel,
  type LiveAssignmentPerson,
  type LiveAssignmentTimelineRow,
  type LiveAssignmentsPayload,
} from "@/lib/live/assignments";
import { normalizeSearchText } from "@/lib/search";
import { useVisiblePoll } from "../../../_components/use-visible-poll";

function formatAssignmentTime(iso: string): string {
  if (!iso) return "—";
  try {
    return new Intl.DateTimeFormat("es-MX", {
      weekday: "short",
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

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
  const [selectedUserId, setSelectedUserId] = useState<number | null>(
    () => initial.persons[0]?.wcaUserId ?? null,
  );

  useEffect(() => {
    setData(initial);
    setError(null);
    setSelectedUserId((prev) => {
      if (prev != null && initial.persons.some((p) => p.wcaUserId === prev)) {
        return prev;
      }
      return initial.persons[0]?.wcaUserId ?? null;
    });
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

  const filteredPersons = useMemo(() => {
    const normalizedQuery = normalizeSearchText(searchQuery.trim());
    if (!normalizedQuery) return data.persons;

    return data.persons.filter((person) => {
      const name = normalizeSearchText(person.name);
      const wcaId = normalizeSearchText(person.wcaId);
      return name.includes(normalizedQuery) || wcaId.includes(normalizedQuery);
    });
  }, [data.persons, searchQuery]);

  const selectedPerson: LiveAssignmentPerson | null = useMemo(
    () =>
      data.persons.find((p) => p.wcaUserId === selectedUserId) ??
      filteredPersons[0] ??
      null,
    [data.persons, filteredPersons, selectedUserId],
  );

  const activeUserId = selectedPerson?.wcaUserId ?? null;

  const rows: LiveAssignmentTimelineRow[] = useMemo(() => {
    if (activeUserId == null) return [];
    return data.timelines[String(activeUserId)] ?? [];
  }, [activeUserId, data.timelines]);

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h2 className="text-lg font-semibold">Asignaciones</h2>
        <p className="text-sm text-muted-foreground">
          Consulta grupos, roles de staff y estaciones de cada persona.
        </p>
      </div>

      {error ? (
        <p className="text-sm text-amber-700 dark:text-amber-400">{error}</p>
      ) : null}

      {data.persons.length === 0 ? (
        <p className="text-muted-foreground">
          Aún no hay asignaciones publicadas en el WCIF de esta competencia.
        </p>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[minmax(16rem,20rem)_minmax(0,1fr)]">
          <div className="space-y-3">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
                placeholder="Buscar por nombre o WCA ID…"
                aria-label="Buscar persona"
                className="pl-9"
              />
            </div>

            <ul
              className="max-h-[28rem] overflow-y-auto rounded-md border divide-y"
              role="listbox"
              aria-label="Personas con asignaciones"
            >
              {filteredPersons.length === 0 ? (
                <li className="px-3 py-4 text-sm text-muted-foreground">
                  Sin coincidencias.
                </li>
              ) : (
                filteredPersons.map((person) => {
                  const selected = person.wcaUserId === activeUserId;
                  return (
                    <li key={person.wcaUserId}>
                      <button
                        type="button"
                        role="option"
                        aria-selected={selected}
                        onClick={() => setSelectedUserId(person.wcaUserId)}
                        className={cn(
                          "flex w-full flex-col items-start gap-0.5 px-3 py-2.5 text-left text-sm transition-colors",
                          selected
                            ? "bg-accent text-accent-foreground"
                            : "hover:bg-muted/60",
                        )}
                      >
                        <span className="font-medium leading-tight">
                          {person.name}
                        </span>
                        {person.wcaId ? (
                          <span className="text-xs text-muted-foreground font-mono">
                            {person.wcaId}
                          </span>
                        ) : null}
                      </button>
                    </li>
                  );
                })
              )}
            </ul>
          </div>

          <div className="space-y-3 min-w-0">
            {selectedPerson ? (
              <>
                <div>
                  <h3 className="text-base font-semibold">
                    {selectedPerson.name}
                  </h3>
                  {selectedPerson.wcaId ? (
                    <p className="text-sm text-muted-foreground font-mono">
                      {selectedPerson.wcaId}
                    </p>
                  ) : null}
                </div>

                <div className="rounded-md border overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Inicio</TableHead>
                        <TableHead>Actividad</TableHead>
                        <TableHead>Sala</TableHead>
                        <TableHead>Rol</TableHead>
                        <TableHead>Estación</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {rows.length === 0 ? (
                        <TableRow>
                          <TableCell
                            colSpan={5}
                            className="text-center text-muted-foreground"
                          >
                            Sin asignaciones
                          </TableCell>
                        </TableRow>
                      ) : (
                        rows.map((row) => (
                          <TableRow
                            key={`${row.activityId}-${row.assignmentCode}`}
                            className={
                              row.orphan ? "bg-destructive/5" : undefined
                            }
                          >
                            <TableCell className="tabular-nums whitespace-nowrap">
                              {formatAssignmentTime(row.startTime)}
                            </TableCell>
                            <TableCell>
                              <div className="font-medium">
                                {row.activityName}
                              </div>
                              <div className="text-xs text-muted-foreground font-mono">
                                {row.activityCode}
                                {row.groupNumber != null
                                  ? ` · G${row.groupNumber}`
                                  : ""}
                              </div>
                              {row.orphan ? (
                                <Badge variant="destructive" className="mt-1">
                                  Sin actividad
                                </Badge>
                              ) : null}
                            </TableCell>
                            <TableCell>{row.roomName}</TableCell>
                            <TableCell>
                              {liveAssignmentCodeLabel(row.assignmentCode)}
                            </TableCell>
                            <TableCell className="tabular-nums">
                              {row.stationNumber ?? "—"}
                            </TableCell>
                          </TableRow>
                        ))
                      )}
                    </TableBody>
                  </Table>
                </div>
              </>
            ) : (
              <p className="text-sm text-muted-foreground">
                Elige una persona para ver su línea de tiempo de asignaciones.
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
