"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowLeft, ExternalLink, Search, TrendingUp } from "lucide-react";
import { Badge } from "@workspace/ui/components/badge";
import { Button } from "@workspace/ui/components/button";
import { Input } from "@workspace/ui/components/input";
import { Skeleton } from "@workspace/ui/components/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@workspace/ui/components/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@workspace/ui/components/table";
import { Tabs, TabsList, TabsTrigger } from "@workspace/ui/components/tabs";
import { cn } from "@workspace/ui/lib/utils";
import { parseAsStringLiteral, useQueryState } from "nuqs";
import { RecordValue } from "@workspace/shared/components/record-badges";
import { StateFlag } from "@workspace/shared/components/state-flag";
import { authClient, useGatedSession } from "@/lib/auth-client";
import type { LivePersonResultEntry } from "@/lib/aggregate";
import type { LiveAssignmentTimelineRow } from "@/lib/assignments";
import {
  competitorPersonId,
  parseCompetitorPersonId,
  selectionPersonId,
} from "@/lib/competitor-person-id";
import { livePlaceHighlight, liveRoundNumberLabel } from "@/lib/format";
import type { PersonAffiliations } from "@workspace/shared/person-affiliations";
import type { PersonPrSummary } from "@/lib/stats";
import { WEB_APP_URL } from "@/lib/site";
import type { LiveCompetitionMeta } from "@/lib/types";
import type { LiveWcifPerson } from "@/lib/wcif-persons";
import { CompetitionLogo } from "@workspace/shared/components/competition-logo";
import { reportError } from "@workspace/shared/report-error";
import { normalizeSearchText } from "@workspace/shared/search";
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@workspace/ui/components/avatar";
import { livePlaceCellClassName } from "../../../_components/live-place-cell";
import { LiveRegion } from "../../../_components/live-region";
import { LiveResultValue } from "../../../_components/live-result-value";
import { LiveShareButton } from "../../../_components/share/live-share-button";
import { buildCompetitorShareCard } from "../../../_components/share/live-share-data";
import { useVisiblePoll } from "../../../_components/use-visible-poll";
import { AssignmentItem } from "../../assignments/_components/assignment-item";
import { ROLE_DOT_STYLES } from "../../assignments/_components/assignment-role-badge";
import {
  assignmentRoleKind,
  groupAssignmentsByDay,
} from "../../assignments/_components/format";

type LivePersonResultsPayload = {
  competition: LiveCompetitionMeta;
  persons: LiveWcifPerson[];
  events: { id: string; name: string }[];
  states: { id: string; name: string }[];
  results: LivePersonResultEntry[];
  prs: PersonPrSummary | null;
  affiliations: PersonAffiliations | null;
  selected: {
    wcaId: string | null;
    registrantId: number | null;
  };
  officialLiveUrl: string;
};

const ALL_STATES = "__all__";
const PERSON_TABS = ["results", "assignments"] as const;

function initials(name: string | null | undefined): string {
  const parts = (name ?? "").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  const first = parts[0]!.charAt(0);
  const last = parts.length > 1 ? parts[parts.length - 1]!.charAt(0) : "";
  return (first + last).toUpperCase();
}

function AffiliationChip({
  name,
  logo,
  href,
}: {
  name: string;
  logo: string | null;
  href: string;
}) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs transition-colors hover:bg-muted"
    >
      <CompetitionLogo src={logo} alt="" size={16} className="rounded-sm" />
      <span className="font-medium">{name}</span>
    </a>
  );
}

function PrCounter({ prs }: { prs: PersonPrSummary }) {
  const hasPrs = prs.total > 0;
  return (
    <div
      className={cn(
        "inline-flex flex-wrap items-center gap-x-2 gap-y-1 rounded-full border px-3 py-1 text-sm",
        hasPrs
          ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300"
          : "text-muted-foreground",
      )}
    >
      <TrendingUp className="size-4" aria-hidden />
      <span className="font-semibold tabular-nums">
        {prs.total} {prs.total === 1 ? "PR" : "PRs"}
      </span>
      {hasPrs ? (
        <>
          <span className="text-xs opacity-80">
            {prs.single} single · {prs.average} average
            {prs.firstTime > 0 ? ` · ${prs.firstTime} primera marca` : ""}
          </span>
          <span className="inline-flex items-center gap-1">
            {prs.eventIds.map((eventId) => (
              <span
                key={eventId}
                className={`cubing-icon event-${eventId} text-base`}
                role="img"
                aria-label={eventId}
              />
            ))}
          </span>
        </>
      ) : null}
    </div>
  );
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
  const pathname = usePathname();
  const { data: session, isPending: sessionPending } = useGatedSession();
  const isPersonDetail = Boolean(personId);

  const [data, setData] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const [activeTab, setActiveTab] = useQueryState(
    "tab",
    parseAsStringLiteral(PERSON_TABS)
      .withDefault("results")
      .withOptions({ clearOnDefault: true }),
  );
  const [searchQuery, setSearchQuery] = useState("");
  const [stateFilter, setStateFilter] = useState<string>(ALL_STATES);
  const [eventFilter, setEventFilter] = useState<string[]>([]);

  const basePath = `/${competitionId}/competitors`;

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

  const eventNameById = useMemo(
    () => new Map(data.events.map((e) => [e.id, e.name])),
    [data.events],
  );

  const filteredPersons = useMemo(() => {
    const normalizedQuery = normalizeSearchText(searchQuery.trim());

    return orderedPersons.filter((person) => {
      if (stateFilter !== ALL_STATES && person.stateId !== stateFilter) {
        return false;
      }
      if (
        eventFilter.length > 0 &&
        !eventFilter.some((id) => person.eventIds.includes(id))
      ) {
        return false;
      }
      if (!normalizedQuery) return true;
      const name = normalizeSearchText(person.name);
      const wcaId = normalizeSearchText(person.wcaId);
      const idQuery = normalizedQuery.replace(/^#/, "");
      return (
        name.includes(normalizedQuery) ||
        wcaId.includes(normalizedQuery) ||
        (idQuery !== "" && String(person.registrantId).includes(idQuery))
      );
    });
  }, [orderedPersons, searchQuery, stateFilter, eventFilter]);

  function toggleEventFilter(eventId: string) {
    setEventFilter((prev) =>
      prev.includes(eventId)
        ? prev.filter((id) => id !== eventId)
        : [...prev, eventId],
    );
  }

  const hasActiveFilters =
    searchQuery.trim() !== "" ||
    stateFilter !== ALL_STATES ||
    eventFilter.length > 0;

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
          <div className="flex items-start gap-4">
            <Avatar className="size-16 sm:size-20">
              {selectedPerson?.avatarUrl ? (
                <AvatarImage
                  src={selectedPerson.avatarUrl}
                  alt={selectedPerson.name}
                />
              ) : null}
              <AvatarFallback className="text-lg font-semibold">
                {initials(selectedPerson?.name)}
              </AvatarFallback>
            </Avatar>
            <div className="min-w-0 flex-1 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-lg font-semibold">
                  {selectedPerson?.name ?? "Competidor"}
                </h2>
                {selectedPerson?.wcaId ? (
                  <Button variant="outline" size="sm" asChild>
                    <a
                      href={`${WEB_APP_URL}/persons/${selectedPerson.wcaId}`}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <ExternalLink className="size-3.5" />
                      Ver perfil en Cubing México
                    </a>
                  </Button>
                ) : null}
              </div>
              {selectedPerson ? (
                <>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                    <LiveRegion
                      countryIso2={selectedPerson.countryIso2}
                      stateId={selectedPerson.stateId}
                      stateName={selectedPerson.stateName}
                    />
                    {data.affiliations?.team ? (
                      <AffiliationChip
                        name={data.affiliations.team.name}
                        logo={
                          data.affiliations.team.icon ??
                          data.affiliations.team.image
                        }
                        href={`${WEB_APP_URL}/teams/${data.affiliations.team.stateId}`}
                      />
                    ) : null}
                    {data.affiliations?.communities.map((community) => (
                      <AffiliationChip
                        key={community.id}
                        name={community.name}
                        logo={community.icon ?? community.image}
                        href={`${WEB_APP_URL}/communities/${community.id}`}
                      />
                    ))}
                  </div>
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
                </>
              ) : null}
            </div>
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <h2 className="text-lg font-semibold">Competidores</h2>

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
          <div className="flex flex-col gap-3 sm:flex-row">
            <div className="relative w-full sm:max-w-md">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
                placeholder="Buscar por nombre, ID o WCA ID…"
                aria-label="Buscar competidor"
                className="pl-9"
              />
            </div>
            {data.states.length > 0 ? (
              <Select value={stateFilter} onValueChange={setStateFilter}>
                <SelectTrigger
                  className="w-full sm:w-56"
                  aria-label="Filtrar por estado"
                >
                  <SelectValue placeholder="Estado" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={ALL_STATES}>Todos los estados</SelectItem>
                  {data.states.map((state) => (
                    <SelectItem key={state.id} value={state.id}>
                      <span className="inline-flex items-center gap-1.5">
                        <StateFlag stateId={state.id} />
                        {state.name}
                      </span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            ) : null}
          </div>

          {data.events.length > 0 ? (
            <div className="flex flex-col gap-2">
              <span className="text-sm font-semibold">Eventos</span>
              <div className="flex flex-wrap gap-2">
                {data.events.map((event) => {
                  const active = eventFilter.includes(event.id);
                  return (
                    <Button
                      key={event.id}
                      type="button"
                      variant="outline"
                      size="icon"
                      title={event.name}
                      aria-label={event.name}
                      aria-pressed={active}
                      className={cn(
                        "size-10 text-muted-foreground",
                        active && "border-primary bg-accent text-primary",
                      )}
                      onClick={() => toggleEventFilter(event.id)}
                    >
                      <span
                        className={`cubing-icon event-${event.id} text-2xl`}
                        aria-hidden
                      />
                    </Button>
                  );
                })}
              </div>
            </div>
          ) : null}

          {hasActiveFilters ? (
            <div className="flex items-center gap-3 text-sm text-muted-foreground">
              <span>
                {filteredPersons.length} de {data.persons.length} competidores
              </span>
              <Button
                type="button"
                variant="link"
                size="sm"
                className="h-auto p-0"
                onClick={() => {
                  setSearchQuery("");
                  setStateFilter(ALL_STATES);
                  setEventFilter([]);
                }}
              >
                Limpiar filtros
              </Button>
            </div>
          ) : null}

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
              className="rounded-xl border divide-y"
              aria-label="Competidores"
            >
              {filteredPersons.map((person) => {
                const key = competitorPersonId(person);
                const selected = key === selectedKey;
                const isMe = Boolean(
                  sessionWcaId && person.wcaId === sessionWcaId,
                );
                const muted = person.hasResults === false;

                return (
                  <li key={key}>
                    <Link
                      href={`${basePath}/${encodeURIComponent(key)}`}
                      prefetch={false}
                      scroll={false}
                      aria-current={selected ? "page" : undefined}
                      className={cn(
                        "flex w-full flex-col gap-1.5 px-3 py-2.5 text-left transition-colors hover:bg-muted/60",
                        selected && "bg-muted",
                        muted && "text-muted-foreground opacity-60",
                      )}
                    >
                      <div className="flex w-full items-center gap-2">
                        <span
                          className={cn(
                            "min-w-0 flex-1 truncate font-medium",
                            muted && "font-normal",
                          )}
                        >
                          {person.name}
                        </span>
                        {isMe ? <Badge variant="secondary">Tú</Badge> : null}
                        {person.checkInStatus === "absent" ? (
                          <Badge variant="destructive">Ausente</Badge>
                        ) : null}
                        {person.stateName ? (
                          <span className="inline-flex shrink-0 items-center gap-1.5 text-xs text-muted-foreground">
                            <StateFlag stateId={person.stateId} />
                            {person.stateName}
                          </span>
                        ) : null}
                        <span className="shrink-0 font-mono text-xs text-muted-foreground">
                          #{person.registrantId}
                        </span>
                        {person.wcaId ? (
                          <span className="shrink-0 font-mono text-xs text-muted-foreground">
                            {person.wcaId}
                          </span>
                        ) : null}
                      </div>
                      {person.eventIds.length > 0 ? (
                        <div className="flex flex-wrap gap-1.5">
                          {data.events
                            .filter((e) => person.eventIds.includes(e.id))
                            .map((e) => (
                              <span
                                key={e.id}
                                title={eventNameById.get(e.id) ?? e.id}
                                className={cn(
                                  "cubing-icon event-" + e.id,
                                  "text-lg",
                                  eventFilter.includes(e.id)
                                    ? "text-primary"
                                    : "text-muted-foreground",
                                )}
                                aria-label={eventNameById.get(e.id) ?? e.id}
                                role="img"
                              />
                            ))}
                        </div>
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
        <Tabs
          value={activeTab}
          onValueChange={(value) =>
            void setActiveTab(value as (typeof PERSON_TABS)[number])
          }
        >
          <TabsList>
            <TabsTrigger value="results">Resultados</TabsTrigger>
            <TabsTrigger value="assignments">Asignaciones</TabsTrigger>
          </TabsList>
        </Tabs>
      ) : null}

      {isPersonDetail && activeTab === "assignments" ? (
        <section className="space-y-3">
          <h3 className="text-base font-semibold">Asignaciones</h3>
          {assignments.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Sin asignaciones publicadas
            </p>
          ) : (
            <div className="space-y-5">
              {groupAssignmentsByDay(assignments).map((day) => (
                <div key={day.key} className="space-y-2">
                  <h4 className="text-sm font-semibold text-muted-foreground">
                    {day.label}
                  </h4>
                  <ol className="relative space-y-2 border-l-2 border-border pl-5">
                    {day.rows.map((row) => (
                      <li
                        key={`${row.activityId}-${row.assignmentCode}`}
                        className="relative"
                      >
                        <span
                          aria-hidden
                          className={cn(
                            "absolute top-5 -left-[1.6rem] size-3 rounded-full ring-4 ring-background",
                            ROLE_DOT_STYLES[
                              assignmentRoleKind(row.assignmentCode)
                            ],
                          )}
                        />
                        <AssignmentItem row={row} />
                      </li>
                    ))}
                  </ol>
                </div>
              ))}
            </div>
          )}
        </section>
      ) : null}

      {(hasSelection || isPersonDetail) &&
      !(isPersonDetail && activeTab !== "results") ? (
        loading && data.results.length === 0 ? (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <Skeleton className="h-5 w-48" />
              <Skeleton className="h-8 w-24" />
            </div>
            {Array.from({ length: 2 }, (_, groupIdx) => (
              <section key={groupIdx} className="space-y-3">
                <div className="flex items-center gap-2">
                  <Skeleton className="size-6 rounded-md" />
                  <Skeleton className="h-5 w-28" />
                </div>
                <div className="overflow-hidden rounded-xl border">
                  <div className="border-b px-4 py-2.5">
                    <Skeleton className="h-4 w-full" />
                  </div>
                  <div className="divide-y">
                    {Array.from({ length: 3 }, (_, rowIdx) => (
                      <div
                        key={rowIdx}
                        className="flex items-center gap-4 px-4 py-3"
                      >
                        <Skeleton className="h-4 w-28" />
                        <Skeleton className="h-4 w-8" />
                        <Skeleton className="ml-auto h-4 w-14" />
                        <Skeleton className="h-4 w-14" />
                        <Skeleton className="h-4 w-14" />
                      </div>
                    ))}
                  </div>
                </div>
              </section>
            ))}
          </div>
        ) : data.results.length === 0 ? (
          <p className="text-muted-foreground">
            {selectedPerson
              ? `${selectedPerson.name} aún no tiene resultados capturados.`
              : "No hay resultados para esta selección."}
          </p>
        ) : (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 className="text-base font-semibold">
                {isPersonDetail
                  ? "Resultados"
                  : selectedPerson
                    ? `Resultados de ${selectedPerson.name}`
                    : "Resultados"}
              </h3>
              <div className="flex flex-wrap items-center gap-3">
                {data.prs ? <PrCounter prs={data.prs} /> : null}
                {selectedPerson ? (
                  <LiveShareButton
                    competitionId={competitionId}
                    path={`competitors/${encodeURIComponent(competitorPersonId(selectedPerson))}`}
                    title={selectedPerson.name}
                    filename={`${competitionId}-${selectedPerson.wcaId ?? selectedPerson.registrantId}`}
                    card={buildCompetitorShareCard({
                      competitionName: data.competition.name,
                      person: selectedPerson,
                      results: data.results,
                      prs: data.prs,
                    })}
                  />
                ) : null}
              </div>
            </div>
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
                          const { advancement, medal } = livePlaceHighlight(
                            entry.result,
                            place,
                            {
                              isFinal: entry.isFinal,
                              hasPendingPlaces: entry.hasPendingPlaces,
                              isFinished: entry.isFinished,
                            },
                          );

                          return (
                            <TableRow key={entry.result.result_id}>
                              <TableCell>
                                <Link
                                  href={`/${competitionId}/rounds/${encodeURIComponent(entry.roundId)}`}
                                  prefetch={false}
                                  className="hover:underline"
                                >
                                  {liveRoundNumberLabel(entry.roundId)}
                                </Link>
                              </TableCell>
                              <TableCell
                                className={livePlaceCellClassName({
                                  advancement,
                                  medal,
                                })}
                              >
                                {place ?? "—"}
                              </TableCell>
                              {Array.from({ length: attemptCount }, (_, i) => {
                                const value = attemptsByNumber.get(i + 1);
                                return (
                                  <TableCell
                                    key={i}
                                    className="text-right tabular-nums"
                                  >
                                    {value == null ? (
                                      "—"
                                    ) : (
                                      <LiveResultValue
                                        eventId={eventId}
                                        value={value}
                                        type="single"
                                      />
                                    )}
                                  </TableCell>
                                );
                              })}
                              <TableCell className="whitespace-nowrap pr-3 text-right">
                                <RecordValue
                                  regional={entry.result.average_record_tag}
                                  state={entry.result.stateAverageRecord}
                                  female={entry.result.femaleAverageRecord}
                                >
                                  {
                                    <LiveResultValue
                                      eventId={eventId}
                                      value={entry.result.average}
                                      type="average"
                                    />
                                  }
                                </RecordValue>
                              </TableCell>
                              <TableCell className="whitespace-nowrap pr-3 text-right">
                                <RecordValue
                                  regional={entry.result.single_record_tag}
                                  state={entry.result.stateSingleRecord}
                                  female={entry.result.femaleSingleRecord}
                                >
                                  {
                                    <LiveResultValue
                                      eventId={eventId}
                                      value={entry.result.best}
                                      type="single"
                                    />
                                  }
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
        )
      ) : null}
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
