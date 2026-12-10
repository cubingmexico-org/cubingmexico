"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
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
import {
  liveAssignmentCodeLabel,
  type LiveAssignmentsPayload,
} from "@/lib/assignments";
import { normalizeSearchText } from "@workspace/shared/search";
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

  const filteredRows = useMemo(() => {
    const normalizedQuery = normalizeSearchText(searchQuery.trim());
    if (!normalizedQuery) return data.rows;

    return data.rows.filter((row) => {
      const name = normalizeSearchText(row.personName);
      const wcaId = normalizeSearchText(row.wcaId);
      const activity = normalizeSearchText(row.activityName);
      const code = normalizeSearchText(row.activityCode);
      return (
        name.includes(normalizedQuery) ||
        wcaId.includes(normalizedQuery) ||
        activity.includes(normalizedQuery) ||
        code.includes(normalizedQuery)
      );
    });
  }, [data.rows, searchQuery]);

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
          <div className="relative max-w-md">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              placeholder="Buscar por nombre, WCA ID o actividad…"
              aria-label="Buscar asignaciones"
              className="pl-9"
            />
          </div>

          <div className="rounded-md border overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Persona</TableHead>
                  <TableHead>Inicio</TableHead>
                  <TableHead>Actividad</TableHead>
                  <TableHead>Sala</TableHead>
                  <TableHead>Rol</TableHead>
                  <TableHead>Estación</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredRows.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={6}
                      className="text-center text-muted-foreground"
                    >
                      Sin coincidencias.
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredRows.map((row) => {
                    const personKey =
                      row.wcaId ||
                      (row.registrantId != null
                        ? `r-${row.registrantId}`
                        : null);
                    return (
                      <TableRow
                        key={`${row.wcaUserId}-${row.activityId}-${row.assignmentCode}`}
                        className={row.orphan ? "bg-destructive/5" : undefined}
                      >
                        <TableCell>
                          {personKey ? (
                            <Link
                              href={`/${competitionId}/competitors/${encodeURIComponent(personKey)}`}
                              prefetch={false}
                              className="font-medium hover:underline"
                            >
                              {row.personName}
                            </Link>
                          ) : (
                            <span className="font-medium">
                              {row.personName}
                            </span>
                          )}
                          {row.wcaId ? (
                            <div className="text-xs text-muted-foreground font-mono">
                              {row.wcaId}
                            </div>
                          ) : null}
                          {absentUserIds.has(row.wcaUserId) ? (
                            <Badge variant="destructive" className="mt-1">
                              Ausente
                            </Badge>
                          ) : null}
                        </TableCell>
                        <TableCell className="tabular-nums whitespace-nowrap">
                          {formatAssignmentTime(row.startTime)}
                        </TableCell>
                        <TableCell>
                          <div className="font-medium">{row.activityName}</div>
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
                    );
                  })
                )}
              </TableBody>
            </Table>
          </div>
        </>
      )}
    </div>
  );
}
