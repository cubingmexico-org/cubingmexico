"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Button } from "@workspace/ui/components/button";
import { Input } from "@workspace/ui/components/input";
import { Label } from "@workspace/ui/components/label";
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
import {
  parseAsInteger,
  parseAsString,
  parseAsStringLiteral,
  useQueryState,
} from "nuqs";
import { RecordValue } from "@workspace/shared/components/record-badges";
import { StateFlag } from "@workspace/shared/components/state-flag";
import type { LivePodiumEventGroup } from "@/lib/aggregate";
import { liveMedalPlace } from "@/lib/format";
import type { LiveCompetitionMeta } from "@/lib/types";
import { livePlaceCellClassName } from "../../../_components/live-place-cell";
import { LiveRegion } from "../../../_components/live-region";
import { useVisiblePoll } from "../../../_components/use-visible-poll";
import { LiveResultValue } from "../../../_components/live-result-value";
import { liveCompetitorHref } from "@/lib/competitor-person-id";
import { LiveShareButton } from "../../../_components/share/live-share-button";
import {
  buildPodiumEventShareCard,
  buildPodiumOverviewShareCard,
} from "../../../_components/share/live-share-data";

type LivePodiumsPayload = {
  competition: LiveCompetitionMeta;
  groups: LivePodiumEventGroup[];
  officialLiveUrl: string;
};

const MODES = ["general", "state", "female", "newcomer", "age"] as const;
type Mode = (typeof MODES)[number];

const MODE_LABELS: Record<Mode, string> = {
  general: "General",
  state: "Por estado",
  female: "Femenil",
  newcomer: "Novatos",
  age: "Por edad",
};

const ROUND_SOURCES = ["final", "first"] as const;
type RoundSource = (typeof ROUND_SOURCES)[number];

const ROUND_SOURCE_LABELS: Record<RoundSource, string> = {
  final: "Finales",
  first: "Primeras rondas",
};

/** Query string sent to the API for each mode. State is filtered on the client. */
function podiumQuery(
  mode: Mode,
  age: { min: number; max: number } | null,
  round: RoundSource,
): string | null {
  if (mode === "female" || mode === "newcomer") {
    const params = new URLSearchParams({ podium: mode });
    if (round === "first") params.set("round", "first");
    return params.toString();
  }
  if (mode === "age") {
    if (!age) return null;
    const params = new URLSearchParams({
      podium: "age",
      minAge: String(age.min),
      maxAge: String(age.max),
    });
    if (round === "first") params.set("round", "first");
    return params.toString();
  }
  return "";
}

export function LivePodiumsView({
  competitionId,
  initial,
  canFilterByAge,
}: {
  competitionId: string;
  initial: LivePodiumsPayload;
  /** Organizers and delegates only; the server enforces this too. */
  canFilterByAge: boolean;
}) {
  const [modeParam, setModeParam] = useQueryState(
    "podio",
    parseAsStringLiteral(MODES)
      .withDefault("general")
      .withOptions({ clearOnDefault: true }),
  );
  const [stateId, setStateId] = useQueryState("estado", parseAsString);
  const [minAge, setMinAge] = useQueryState("minAge", parseAsInteger);
  const [maxAge, setMaxAge] = useQueryState("maxAge", parseAsInteger);
  const [roundSource, setRoundSource] = useQueryState(
    "ronda",
    parseAsStringLiteral(ROUND_SOURCES)
      .withDefault("final")
      .withOptions({ clearOnDefault: true }),
  );

  const mode: Mode =
    modeParam === "age" && !canFilterByAge ? "general" : modeParam;
  const supportsRoundChoice =
    mode === "female" || mode === "newcomer" || mode === "age";
  const ageRange =
    minAge != null && maxAge != null && minAge >= 0 && minAge <= maxAge
      ? { min: minAge, max: maxAge }
      : null;

  const [minDraft, setMinDraft] = useState(minAge?.toString() ?? "");
  const [maxDraft, setMaxDraft] = useState(maxAge?.toString() ?? "");
  const [error, setError] = useState<string | null>(null);

  const requestQuery = podiumQuery(mode, ageRange, roundSource);

  // Payload for the query it was loaded with. The server-rendered payload is
  // the general podium, which is also the state mode's source data.
  const [loaded, setLoaded] = useState<{
    query: string;
    payload: LivePodiumsPayload;
  }>({ query: "", payload: initial });
  const loadedQueryRef = useRef("");
  const queryRef = useRef<string | null>(requestQuery);

  const poll = useCallback(async () => {
    const query = queryRef.current;
    if (query == null) return;
    try {
      const url = `/api/live/${encodeURIComponent(competitionId)}/podiums${query ? `?${query}` : ""}`;
      const response = await fetch(url);
      // The user switched filters while this request was in flight.
      if (queryRef.current !== query) return;
      if (!response.ok) {
        const json = (await response.json().catch(() => null)) as {
          message?: string;
        } | null;
        setError(json?.message ?? "No se pudieron actualizar los podios.");
        return;
      }
      const json = (await response.json()) as {
        success: boolean;
        data?: LivePodiumsPayload;
      };
      if (json.success && json.data) {
        loadedQueryRef.current = query;
        setLoaded({ query, payload: json.data });
        setError(null);
      }
    } catch {
      setError("No se pudieron actualizar los podios.");
    }
  }, [competitionId, setError, setLoaded]);

  useEffect(() => {
    queryRef.current = requestQuery;
    if (requestQuery == null) return;
    if (loadedQueryRef.current === requestQuery) return;
    void poll();
  }, [requestQuery, poll]);

  useVisiblePoll(poll);

  const payload = loaded.query === requestQuery ? loaded.payload : null;

  // Only states with a place on the overall podium, so every option has results.
  const stateOptions = useMemo(() => {
    const names = new Map<string, string>();
    for (const group of payload?.groups ?? []) {
      for (const entry of group.entries) {
        const competitor = entry.competitor;
        if (competitor?.stateId && competitor.stateName) {
          names.set(competitor.stateId, competitor.stateName);
        }
      }
    }
    return [...names]
      .map(([id, name]) => ({ id, name }))
      .sort((a, b) => a.name.localeCompare(b.name, "es"));
  }, [payload]);

  const selectedState = stateOptions.find((state) => state.id === stateId);

  const groups = useMemo(() => {
    if (!payload) return [];
    if (mode !== "state" || !stateId) return payload.groups;
    return payload.groups
      .map((group) => ({
        ...group,
        entries: group.entries.filter(
          (entry) => entry.competitor?.stateId === stateId,
        ),
      }))
      .filter((group) => group.entries.length > 0);
  }, [payload, mode, stateId]);

  const isFiltered = mode !== "general";
  const heading =
    mode === "state" && selectedState
      ? `Podios · ${selectedState.name}`
      : mode === "female"
        ? "Podios femeniles"
        : mode === "newcomer"
          ? "Podios novatos"
          : mode === "age" && ageRange
            ? `Podios · ${ageRange.min}–${ageRange.max} años`
            : "Podios";

  function applyAgeRange() {
    const min = Number(minDraft);
    const max = Number(maxDraft);
    if (!Number.isInteger(min) || !Number.isInteger(max)) return;
    if (min < 0 || max > 120 || min > max) return;
    void setMinAge(min);
    void setMaxAge(max);
    void setModeParam("age");
  }

  const ageDraftValid =
    minDraft !== "" &&
    maxDraft !== "" &&
    Number(minDraft) >= 0 &&
    Number(maxDraft) <= 120 &&
    Number(minDraft) <= Number(maxDraft);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-semibold">{heading}</h2>
        <div className="flex flex-wrap items-center gap-2">
          <Select
            value={mode}
            onValueChange={(value) => void setModeParam(value as Mode)}
          >
            <SelectTrigger
              className="w-full sm:w-44"
              aria-label="Tipo de podio"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="general">{MODE_LABELS.general}</SelectItem>
              <SelectItem value="state">{MODE_LABELS.state}</SelectItem>
              <SelectItem value="female">{MODE_LABELS.female}</SelectItem>
              <SelectItem value="newcomer">{MODE_LABELS.newcomer}</SelectItem>
              {canFilterByAge ? (
                <SelectItem value="age">{MODE_LABELS.age}</SelectItem>
              ) : null}
            </SelectContent>
          </Select>
          {supportsRoundChoice ? (
            <Select
              value={roundSource}
              onValueChange={(value) =>
                void setRoundSource(value as RoundSource)
              }
            >
              <SelectTrigger
                className="w-full sm:w-44"
                aria-label="Ronda del podio"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="final">
                  {ROUND_SOURCE_LABELS.final}
                </SelectItem>
                <SelectItem value="first">
                  {ROUND_SOURCE_LABELS.first}
                </SelectItem>
              </SelectContent>
            </Select>
          ) : null}
          {!isFiltered && payload && payload.groups.length > 0 ? (
            <LiveShareButton
              competitionId={competitionId}
              path="podiums"
              title="Podios"
              filename={`${competitionId}-podios`}
              card={buildPodiumOverviewShareCard({
                competitionName: payload.competition.name,
                groups: payload.groups,
              })}
            />
          ) : null}
        </div>
      </div>

      {mode === "state" ? (
        <div className="flex flex-wrap items-center gap-2">
          {stateOptions.length > 0 ? (
            <Select
              value={stateId ?? ""}
              onValueChange={(value) => void setStateId(value)}
            >
              <SelectTrigger className="w-full sm:w-64" aria-label="Estado">
                <SelectValue placeholder="Elige un estado" />
              </SelectTrigger>
              <SelectContent>
                {stateOptions.map((state) => (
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
      ) : null}

      {mode === "age" && canFilterByAge ? (
        <div className="flex flex-wrap items-end gap-2">
          <div className="grid gap-1 text-sm">
            <Label
              htmlFor="podium-min-age"
              className="font-normal text-muted-foreground"
            >
              Edad mínima
            </Label>
            <Input
              id="podium-min-age"
              type="number"
              inputMode="numeric"
              min={0}
              max={120}
              value={minDraft}
              onChange={(event) => setMinDraft(event.target.value)}
              className="w-28"
            />
          </div>
          <div className="grid gap-1 text-sm">
            <Label
              htmlFor="podium-max-age"
              className="font-normal text-muted-foreground"
            >
              Edad máxima
            </Label>
            <Input
              id="podium-max-age"
              type="number"
              inputMode="numeric"
              min={0}
              max={120}
              value={maxDraft}
              onChange={(event) => setMaxDraft(event.target.value)}
              className="w-28"
            />
          </div>
          <Button
            type="button"
            onClick={applyAgeRange}
            disabled={!ageDraftValid}
          >
            Aplicar
          </Button>
        </div>
      ) : null}

      {error ? (
        <p className="text-sm text-amber-700 dark:text-amber-400">{error}</p>
      ) : null}

      {mode === "state" && !stateId ? (
        <p className="text-muted-foreground">
          Elige un estado para ver sus podios.
        </p>
      ) : mode === "age" && !ageRange ? (
        <p className="text-muted-foreground">
          Elige un rango de edad y pulsa Aplicar.
        </p>
      ) : !payload ? (
        <p className="text-muted-foreground">Cargando podios…</p>
      ) : groups.length === 0 ? (
        <p className="text-muted-foreground">
          {mode === "state" && selectedState
            ? `Nadie de ${selectedState.name} ha subido al podio todavía.`
            : supportsRoundChoice && roundSource === "first"
              ? "Aún no hay podios. Aparecerán cuando las primeras rondas tengan lugares definidos."
              : "Aún no hay podios. Aparecerán cuando las finales tengan lugares definidos."}
        </p>
      ) : (
        <div className="space-y-8">
          {groups.map((group) => {
            const attemptCount = Math.max(
              1,
              ...group.entries.map((e) => e.result.attempts.length),
            );

            return (
              <section key={group.eventId} className="space-y-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`cubing-icon event-${group.eventId} text-xl`}
                    aria-hidden
                  />
                  <h3 className="text-base font-semibold">{group.eventName}</h3>
                  <Link
                    href={`/${competitionId}/rounds/${encodeURIComponent(group.roundId)}`}
                    prefetch={false}
                    className="text-sm text-muted-foreground hover:underline"
                  >
                    {group.roundLabel}
                  </Link>
                  {!isFiltered && payload ? (
                    <div className="ml-auto">
                      <LiveShareButton
                        competitionId={competitionId}
                        path={`rounds/${encodeURIComponent(group.roundId)}`}
                        title={`Podio ${group.eventName}`}
                        filename={`${competitionId}-podio-${group.eventId}`}
                        card={buildPodiumEventShareCard({
                          competitionName: payload.competition.name,
                          group,
                        })}
                      />
                    </div>
                  ) : null}
                </div>
                <div className="overflow-x-auto rounded-xl border">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="w-14 text-center">#</TableHead>
                        <TableHead>Competidor</TableHead>
                        <TableHead>Región</TableHead>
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
                      {group.entries.map((entry) => {
                        const { result, competitor } = entry;
                        const attemptsByNumber = new Map(
                          result.attempts.map((a) => [
                            a.attempt_number,
                            a.value,
                          ]),
                        );
                        const medal = liveMedalPlace(entry.place);
                        const name =
                          competitor?.name ??
                          `Registrant ${result.registration_id}`;

                        return (
                          <TableRow key={result.result_id}>
                            <TableCell
                              className={livePlaceCellClassName({ medal })}
                            >
                              {entry.place}
                            </TableCell>
                            <TableCell>
                              {competitor ? (
                                <Link
                                  href={liveCompetitorHref(
                                    competitionId,
                                    competitor,
                                  )}
                                  prefetch={false}
                                  className="font-medium hover:underline"
                                >
                                  {name}
                                </Link>
                              ) : (
                                <span className="font-medium">{name}</span>
                              )}
                            </TableCell>
                            <TableCell>
                              <LiveRegion
                                countryIso2={competitor?.country_iso2}
                                stateId={competitor?.stateId}
                                stateName={competitor?.stateName}
                              />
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
                                      eventId={group.eventId}
                                      value={value}
                                      type="single"
                                    />
                                  )}
                                </TableCell>
                              );
                            })}
                            <TableCell className="whitespace-nowrap pr-3 text-right">
                              <RecordValue
                                regional={result.average_record_tag}
                                state={result.stateAverageRecord}
                                female={result.femaleAverageRecord}
                              >
                                {
                                  <LiveResultValue
                                    eventId={group.eventId}
                                    value={result.average}
                                    type="average"
                                  />
                                }
                              </RecordValue>
                            </TableCell>
                            <TableCell className="whitespace-nowrap pr-3 text-right">
                              <RecordValue
                                regional={result.single_record_tag}
                                state={result.stateSingleRecord}
                                female={result.femaleSingleRecord}
                              >
                                {
                                  <LiveResultValue
                                    eventId={group.eventId}
                                    value={result.best}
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
      )}
    </div>
  );
}
