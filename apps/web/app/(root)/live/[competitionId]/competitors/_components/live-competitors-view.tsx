"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ArrowLeft, Search } from "lucide-react";
import { Badge } from "@workspace/ui/components/badge";
import { Button } from "@workspace/ui/components/button";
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
import { RecordValue } from "@/components/record-badges";
import { authClient } from "@/lib/auth-client";
import type { LivePersonResultEntry } from "@/lib/live/aggregate";
import {
  liveAssignmentCodeLabel,
  type LiveAssignmentTimelineRow,
} from "@/lib/live/assignments";
import {
  competitorPersonId,
  parseCompetitorPersonId,
  selectionPersonId,
} from "@/lib/live/competitor-person-id";
import { formatLiveResultValue } from "@/lib/live/format";
import type { LiveCompetitionMeta } from "@/lib/live/types";
import type { LiveWcifPerson } from "@/lib/live/wcif-persons";
import { reportError } from "@/lib/report-error";
import { normalizeSearchText } from "@/lib/search";
import { useVisiblePoll } from "../../../_components/use-visible-poll";

type LivePersonResultsPayload = {
  competition: LiveCompetitionMeta;
  persons: LiveWcifPerson[];
  results: LivePersonResultEntry[];
  selected: {
    wcaId: string | null;
    registrantId: number | null;
  };
  officialLiveUrl: string;
};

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

export function LiveCompetitorsView({
  competitionId,
  initial,
  personId = null,
  assignments = [],
}: {
  competitionId: string;
  initial: LivePersonResultsPayload;
  personId?: string | null;
  assignments?: LiveAssignmentTimelineRow[];
}) {
  const router = useRouter();
  const pathname = usePathname();
  const { data: session, isPending: sessionPending } = authClient.useSession();
  const isPersonDetail = Boolean(personId);

  const [data, setData] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  const basePath = `/live/${competitionId}/competitors`;

  const selectedKey = useMemo(() => {
    if (personId) {
      const parsed = parseCompetitorPersonId(personId);
      return selectionPersonId(parsed);
    }
    return selectionPersonId(data.selected);
  }, [personId, data.selected]);

  const selectedPerson = useMemo(
    () =>
      data.persons.find((p) => competitorPersonId(p) === selectedKey) ?? null,
    [data.persons, selectedKey],
  );

  const sessionWcaId = session?.user?.wcaId ?? null;
  const isSessionCompeting = useMemo(
    () =>
      Boolean(
        sessionWcaId && data.persons.some((p) => p.wcaId === sessionWcaId),
      ),
    [data.persons, sessionWcaId],
  );

  const orderedPersons = useMemo(() => {
    if (!isSessionCompeting || !sessionWcaId) return data.persons;
    const me = data.persons.find((p) => p.wcaId === sessionWcaId);
    if (!me) return data.persons;
    return [me, ...data.persons.filter((p) => p.wcaId !== sessionWcaId)];
  }, [data.persons, isSessionCompeting, sessionWcaId]);

  const filteredPersons = useMemo(() => {
    const normalizedQuery = normalizeSearchText(searchQuery.trim());
    if (!normalizedQuery) return orderedPersons;

    return orderedPersons.filter((person) => {
      const name = normalizeSearchText(person.name);
      const wcaId = normalizeSearchText(person.wcaId);
      return name.includes(normalizedQuery) || wcaId.includes(normalizedQuery);
    });
  }, [orderedPersons, searchQuery]);

  const navigateToPerson = useCallback(
    (nextPersonId: string) => {
      router.push(`${basePath}/${encodeURIComponent(nextPersonId)}`, {
        scroll: false,
      });
    },
    [basePath, router],
  );

  // Default to logged-in WCA ID when on the list route and they are competing.
  useEffect(() => {
    if (sessionPending) return;
    if (personId) return;
    if (!sessionWcaId || !isSessionCompeting) return;
    navigateToPerson(sessionWcaId);
  }, [
    sessionPending,
    sessionWcaId,
    isSessionCompeting,
    personId,
    navigateToPerson,
  ]);

  // Keep local state in sync when navigating between person routes.
  useEffect(() => {
    setData(initial);
    setError(null);
    setLoading(false);
  }, [initial]);

  const fetchResults = useCallback(
    async (
      filter: { wcaId: string | null; registrantId: number | null },
      { silent }: { silent?: boolean } = {},
    ) => {
      if (!filter.wcaId && filter.registrantId == null) {
        setData((prev) => ({
          ...prev,
          results: [],
          selected: filter,
        }));
        return;
      }

      if (!silent) setLoading(true);
      try {
        const params = new URLSearchParams();
        if (filter.wcaId) params.set("wcaId", filter.wcaId);
        if (filter.registrantId != null) {
          params.set("registrantId", String(filter.registrantId));
        }
        const response = await fetch(
          `/api/live/${encodeURIComponent(competitionId)}/person-results?${params}`,
        );
        if (!response.ok) {
          setError("No se pudieron actualizar los resultados.");
          return;
        }
        const json = (await response.json()) as {
          success: boolean;
          data?: LivePersonResultsPayload;
        };
        if (json.success && json.data) {
          setData(json.data);
          setError(null);
        }
      } catch {
        setError("No se pudieron actualizar los resultados.");
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [competitionId],
  );

  // Soft-refresh when personId changes without a full SSR payload swap.
  useEffect(() => {
    if (!selectedKey) return;
    const filter = parseCompetitorPersonId(selectedKey);
    if (!filter.wcaId && filter.registrantId == null) return;
    void fetchResults(filter);
  }, [selectedKey, fetchResults]);

  const poll = useCallback(() => {
    if (!selectedKey) return;
    const filter = parseCompetitorPersonId(selectedKey);
    if (!filter.wcaId && filter.registrantId == null) return;
    void fetchResults(filter, { silent: true });
  }, [selectedKey, fetchResults]);

  useVisiblePoll(poll);

  async function signIn() {
    setSigningIn(true);
    try {
      await authClient.signIn.social({
        provider: "wca",
        callbackURL: pathname || basePath,
      });
    } catch (err) {
      reportError(err);
      setSigningIn(false);
    }
  }

  const hasSelection = Boolean(selectedKey);

  return (
    <div className="space-y-6">
      {isPersonDetail ? (
        <div className="space-y-3">
          <Link
            href={basePath}
            prefetch={false}
            className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="size-4" />
            Volver a competidores
          </Link>
          <div className="space-y-1">
            <h2 className="text-lg font-semibold">
              {selectedPerson?.name ?? "Competidor"}
            </h2>
            {selectedPerson ? (
              <dl className="flex flex-wrap gap-x-6 gap-y-1 text-sm text-muted-foreground">
                <div className="flex gap-2">
                  <dt>ID de competidor</dt>
                  <dd className="font-mono text-foreground">
                    {selectedPerson.registrantId}
                  </dd>
                </div>
                {selectedPerson.wcaId ? (
                  <div className="flex gap-2">
                    <dt>WCA ID</dt>
                    <dd className="font-mono text-foreground">
                      {selectedPerson.wcaId}
                    </dd>
                  </div>
                ) : null}
              </dl>
            ) : null}
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="space-y-1">
            <h2 className="text-lg font-semibold">Competidores</h2>
            <p className="text-sm text-muted-foreground">
              Elige un competidor para ver sus resultados en vivo.
            </p>
          </div>

          {!sessionPending && !sessionWcaId ? (
            <Button
              type="button"
              variant="outline"
              disabled={signingIn}
              onClick={() => void signIn()}
            >
              Iniciar sesión con WCA
            </Button>
          ) : null}
        </div>
      )}

      {!isPersonDetail ? (
        <>
          <div className="relative max-w-md">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              placeholder="Buscar por nombre o WCA ID…"
              aria-label="Buscar competidor"
              className="pl-9"
            />
          </div>

          {data.persons.length === 0 ? (
            <p className="text-muted-foreground">
              Aún no hay competidores registrados en esta competencia.
            </p>
          ) : filteredPersons.length === 0 ? (
            <p className="text-muted-foreground">
              No hay competidores que coincidan con tu búsqueda.
            </p>
          ) : (
            <ul
              className="max-h-72 overflow-y-auto rounded-xl border divide-y"
              aria-label="Competidores"
            >
              {filteredPersons.map((person) => {
                const key = competitorPersonId(person);
                const selected = key === selectedKey;
                const isMe = Boolean(
                  sessionWcaId && person.wcaId === sessionWcaId,
                );

                return (
                  <li key={key}>
                    <Link
                      href={`${basePath}/${encodeURIComponent(key)}`}
                      prefetch={false}
                      scroll={false}
                      aria-current={selected ? "page" : undefined}
                      className={cn(
                        "flex w-full items-center gap-2 px-3 py-2.5 text-left transition-colors hover:bg-muted/60",
                        selected && "bg-muted",
                      )}
                    >
                      <span className="min-w-0 flex-1 truncate font-medium">
                        {person.name}
                      </span>
                      {isMe ? <Badge variant="secondary">Tú</Badge> : null}
                      {person.wcaId ? (
                        <span className="shrink-0 font-mono text-xs text-muted-foreground">
                          {person.wcaId}
                        </span>
                      ) : null}
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </>
      ) : null}

      {error ? (
        <p className="text-sm text-amber-700 dark:text-amber-400">{error}</p>
      ) : null}

      {isPersonDetail ? (
        <section className="space-y-3">
          <h3 className="text-base font-semibold">Asignaciones</h3>
          {assignments.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Sin asignaciones publicadas
            </p>
          ) : (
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
                  {assignments.map((row) => (
                    <TableRow
                      key={`${row.activityId}-${row.assignmentCode}`}
                      className={row.orphan ? "bg-destructive/5" : undefined}
                    >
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
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </section>
      ) : null}

      {!hasSelection && !isPersonDetail ? (
        <p className="text-muted-foreground">
          Selecciona un competidor para ver sus resultados en esta competencia.
        </p>
      ) : loading && data.results.length === 0 ? (
        <p className="text-muted-foreground">Cargando resultados…</p>
      ) : data.results.length === 0 ? (
        <p className="text-muted-foreground">
          {selectedPerson
            ? `${selectedPerson.name} aún no tiene resultados capturados.`
            : "No hay resultados para esta selección."}
        </p>
      ) : (
        <div className="space-y-6">
          <h3 className="text-base font-semibold">
            {isPersonDetail
              ? "Resultados"
              : selectedPerson
                ? `Resultados de ${selectedPerson.name}`
                : "Resultados"}
          </h3>
          {groupResultsByEvent(data.results).map(([eventId, entries]) => {
            const attemptCount = Math.max(
              1,
              ...entries.map((e) => e.attempts.length),
            );
            const eventName = entries[0]?.eventName ?? eventId;

            return (
              <section key={eventId} className="space-y-3">
                <h3 className="flex items-center gap-2 text-base font-semibold">
                  <span
                    className={`cubing-icon event-${eventId} text-xl`}
                    aria-hidden
                  />
                  {eventName}
                </h3>
                <div className="overflow-x-auto rounded-xl border">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Ronda</TableHead>
                        <TableHead className="w-14 text-center">#</TableHead>
                        {Array.from({ length: attemptCount }, (_, i) => (
                          <TableHead
                            key={i}
                            className="text-right tabular-nums"
                          >
                            {i + 1}
                          </TableHead>
                        ))}
                        <TableHead className="pr-3 text-right">
                          Average
                        </TableHead>
                        <TableHead className="pr-3 text-right">
                          Single
                        </TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {entries.map((entry) => {
                        const attemptsByNumber = new Map(
                          entry.attempts.map((a) => [
                            a.attempt_number,
                            a.value,
                          ]),
                        );
                        const place =
                          entry.result.local_pos ?? entry.result.global_pos;

                        return (
                          <TableRow key={entry.result.result_id}>
                            <TableCell>
                              <Link
                                href={`/live/${competitionId}/rounds/${encodeURIComponent(entry.roundId)}`}
                                prefetch={false}
                                className="hover:underline"
                              >
                                {entry.roundLabel}
                              </Link>
                            </TableCell>
                            <TableCell className="text-center tabular-nums">
                              {place ?? "—"}
                            </TableCell>
                            {Array.from({ length: attemptCount }, (_, i) => {
                              const value = attemptsByNumber.get(i + 1);
                              return (
                                <TableCell
                                  key={i}
                                  className="text-right tabular-nums"
                                >
                                  {value == null
                                    ? "—"
                                    : formatLiveResultValue(
                                        eventId,
                                        value,
                                        "single",
                                      )}
                                </TableCell>
                              );
                            })}
                            <TableCell className="whitespace-nowrap pr-3 text-right">
                              <RecordValue
                                regional={entry.result.average_record_tag}
                                state={entry.result.stateAverageRecord}
                              >
                                {formatLiveResultValue(
                                  eventId,
                                  entry.result.average,
                                  "average",
                                )}
                              </RecordValue>
                            </TableCell>
                            <TableCell className="whitespace-nowrap pr-3 text-right">
                              <RecordValue
                                regional={entry.result.single_record_tag}
                                state={entry.result.stateSingleRecord}
                              >
                                {formatLiveResultValue(
                                  eventId,
                                  entry.result.best,
                                  "single",
                                )}
                              </RecordValue>
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </div>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}

function groupResultsByEvent(
  results: LivePersonResultEntry[],
): [string, LivePersonResultEntry[]][] {
  const map = new Map<string, LivePersonResultEntry[]>();
  for (const entry of results) {
    const list = map.get(entry.eventId) ?? [];
    list.push(entry);
    map.set(entry.eventId, list);
  }
  return [...map.entries()];
}
