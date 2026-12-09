"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ChevronDown } from "lucide-react";
import {
  Combobox,
  ComboboxAnchor,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxTrigger,
} from "@workspace/ui/components/combobox";
import { Button } from "@workspace/ui/components/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@workspace/ui/components/table";
import { RecordValue } from "@/components/record-badges";
import { authClient } from "@/lib/auth-client";
import type { LivePersonResultEntry } from "@/lib/live/aggregate";
import { formatLiveResultValue } from "@/lib/live/format";
import type { LiveCompetitionMeta } from "@/lib/live/types";
import type { LiveWcifPerson } from "@/lib/live/wcif-persons";
import { reportError } from "@/lib/report-error";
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

function personKey(person: LiveWcifPerson): string {
  return person.wcaId ?? `r:${person.registrantId}`;
}

function parsePersonKey(key: string): {
  wcaId: string | null;
  registrantId: number | null;
} {
  if (key.startsWith("r:")) {
    const id = Number(key.slice(2));
    return {
      wcaId: null,
      registrantId: Number.isFinite(id) ? id : null,
    };
  }
  return { wcaId: key || null, registrantId: null };
}

function selectionKey(selected: {
  wcaId: string | null;
  registrantId: number | null;
}): string {
  if (selected.wcaId) return selected.wcaId;
  if (selected.registrantId != null) return `r:${selected.registrantId}`;
  return "";
}

export function LiveMyResultsView({
  competitionId,
  initial,
}: {
  competitionId: string;
  initial: LivePersonResultsPayload;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { data: session, isPending: sessionPending } = authClient.useSession();

  const [data, setData] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [signingIn, setSigningIn] = useState(false);

  const urlWcaId = searchParams.get("wcaId");
  const urlRegistrantId = searchParams.get("registrantId");

  const selectedKey = useMemo(() => {
    if (urlWcaId) return urlWcaId;
    if (urlRegistrantId) return `r:${urlRegistrantId}`;
    return selectionKey(data.selected);
  }, [urlWcaId, urlRegistrantId, data.selected]);

  const selectedPerson = useMemo(
    () => data.persons.find((p) => personKey(p) === selectedKey) ?? null,
    [data.persons, selectedKey],
  );

  const setSelectionInUrl = useCallback(
    (next: { wcaId: string | null; registrantId: number | null }) => {
      const params = new URLSearchParams();
      if (next.wcaId) {
        params.set("wcaId", next.wcaId);
      } else if (next.registrantId != null) {
        params.set("registrantId", String(next.registrantId));
      }
      const qs = params.toString();
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    },
    [pathname, router],
  );

  // Default to logged-in WCA ID when URL has no selection.
  useEffect(() => {
    if (sessionPending) return;
    if (urlWcaId || urlRegistrantId) return;
    const sessionWcaId = session?.user?.wcaId;
    if (!sessionWcaId) return;
    const match = data.persons.find((p) => p.wcaId === sessionWcaId);
    if (!match) return;
    setSelectionInUrl({
      wcaId: sessionWcaId,
      registrantId: null,
    });
  }, [
    sessionPending,
    session?.user?.wcaId,
    urlWcaId,
    urlRegistrantId,
    data.persons,
    setSelectionInUrl,
  ]);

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

  // Load when URL selection changes.
  useEffect(() => {
    const filter = parsePersonKey(selectedKey);
    if (!filter.wcaId && filter.registrantId == null) return;
    void fetchResults(filter);
  }, [selectedKey, fetchResults]);

  const poll = useCallback(() => {
    const filter = parsePersonKey(selectedKey);
    if (!filter.wcaId && filter.registrantId == null) return;
    void fetchResults(filter, { silent: true });
  }, [selectedKey, fetchResults]);

  useVisiblePoll(poll);

  function onPick(value: string) {
    const filter = parsePersonKey(value);
    setSelectionInUrl(filter);
  }

  async function signIn() {
    setSigningIn(true);
    try {
      await authClient.signIn.social({
        provider: "wca",
        callbackURL:
          pathname + (searchParams.toString() ? `?${searchParams}` : ""),
      });
    } catch (err) {
      reportError(err);
      setSigningIn(false);
    }
  }

  const hasSelection = Boolean(selectedKey);
  const sessionWcaId = session?.user?.wcaId ?? null;

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h2 className="text-lg font-semibold">Mis resultados</h2>
        <p className="text-sm text-muted-foreground">
          Elige un competidor o inicia sesión con tu cuenta WCA para ver tus
          resultados en vivo.
        </p>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
        <div className="w-full max-w-md">
          <Combobox
            value={selectedKey || undefined}
            onValueChange={(value) => {
              if (value) onPick(String(value));
            }}
          >
            <ComboboxAnchor>
              <ComboboxInput placeholder="Buscar competidor…" />
              <ComboboxTrigger>
                <ChevronDown className="size-4" />
              </ComboboxTrigger>
            </ComboboxAnchor>
            <ComboboxContent>
              <ComboboxEmpty>No hay coincidencias.</ComboboxEmpty>
              {data.persons.map((person) => (
                <ComboboxItem
                  key={personKey(person)}
                  value={personKey(person)}
                  outset
                >
                  <span className="truncate">{person.name}</span>
                  {person.wcaId ? (
                    <span className="ml-2 font-mono text-xs text-muted-foreground">
                      {person.wcaId}
                    </span>
                  ) : null}
                </ComboboxItem>
              ))}
            </ComboboxContent>
          </Combobox>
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

        {!sessionPending &&
        sessionWcaId &&
        selectedKey !== sessionWcaId &&
        data.persons.some((p) => p.wcaId === sessionWcaId) ? (
          <Button
            type="button"
            variant="outline"
            onClick={() =>
              setSelectionInUrl({ wcaId: sessionWcaId, registrantId: null })
            }
          >
            Usar mi WCA ID
          </Button>
        ) : null}
      </div>

      {error ? (
        <p className="text-sm text-amber-700 dark:text-amber-400">{error}</p>
      ) : null}

      {!hasSelection ? (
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
