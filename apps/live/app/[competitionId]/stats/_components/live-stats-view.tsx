"use client";

import { useCallback, useRef, useState } from "react";
import Link from "next/link";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@workspace/ui/components/table";
import { cn } from "@workspace/ui/lib/utils";
import { kinchRatioClassName } from "@workspace/shared/kinch-style";
import { formatLiveResultValue } from "@/lib/format";
import type { LiveStatsPayload } from "@/lib/build-stats-payload";
import { LiveRegion } from "../../../_components/live-region";
import { useVisiblePoll } from "../../../_components/use-visible-poll";
import { LiveShareButton } from "../../../_components/share/live-share-button";
import { buildStatsShareCard } from "../../../_components/share/live-share-data";

function EventIcon({ eventId, name }: { eventId: string; name?: string }) {
  return (
    <span
      className={`cubing-icon event-${eventId} text-lg`}
      title={name ?? eventId}
      role="img"
      aria-label={name ?? eventId}
    />
  );
}

function SummaryCard({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-xl border p-4">
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className="mt-1 text-2xl font-semibold tabular-nums">{value}</p>
    </div>
  );
}

export function LiveStatsView({
  competitionId,
  initial,
}: {
  competitionId: string;
  initial: LiveStatsPayload;
}) {
  const [data, setData] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const failuresRef = useRef(0);

  // A single failed poll (e.g. WCA rate limiting) is invisible: we keep the data we
  // have and only warn after consecutive failures.
  const recordFailure = useCallback(() => {
    failuresRef.current += 1;
    if (failuresRef.current >= 2) {
      setError("No se pudieron actualizar las estadísticas.");
    }
  }, []);

  const poll = useCallback(async () => {
    try {
      const response = await fetch(
        `/api/live/${encodeURIComponent(competitionId)}/stats`,
      );
      if (!response.ok) {
        recordFailure();
        return;
      }
      const json = (await response.json()) as {
        success: boolean;
        data?: LiveStatsPayload;
      };
      if (json.success && json.data) {
        setData(json.data);
        setError(null);
        failuresRef.current = 0;
      }
    } catch {
      recordFailure();
    }
  }, [competitionId, recordFailure]);

  useVisiblePoll(poll, 30_000);

  const competitorHref = (key: string) =>
    `/${competitionId}/competitors/${encodeURIComponent(key)}`;
  const eventName = (eventId: string) =>
    data.events.find((e) => e.id === eventId)?.name ?? eventId;

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <h2 className="text-lg font-semibold">Estadísticas</h2>
          <p className="text-sm text-muted-foreground">
            Kinch, récords personales y más, calculados con los resultados de
            esta competencia.
          </p>
        </div>
        {data.kinch.length > 0 || data.prLeaders.length > 0 ? (
          <LiveShareButton
            competitionId={competitionId}
            path="stats"
            title="Estadísticas"
            filename={`${competitionId}-estadisticas`}
            card={buildStatsShareCard({
              competitionName: data.competition.name,
              data,
            })}
          />
        ) : null}
      </div>

      {error ? (
        <p className="text-sm text-amber-700 dark:text-amber-400">{error}</p>
      ) : null}

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <SummaryCard
          label="Competidores con resultados"
          value={data.summary.competitors}
        />
        <SummaryCard label="Récords personales" value={data.summary.prs} />
        <SummaryCard
          label="Competidores con PR"
          value={data.summary.competitorsWithPrs}
        />
        <SummaryCard label="Récords batidos" value={data.summary.records} />
      </div>

      <section className="space-y-3">
        <div className="space-y-1">
          <h3 className="text-base font-semibold">Kinch</h3>
          <p className="text-sm text-muted-foreground">
            Con los resultados de esta competencia (todas las rondas). En cada
            evento, la mejor marca entre todos los competidores vale 100 y las
            demás se miden contra ella. El Kinch es el promedio de todos los
            eventos.
          </p>
        </div>
        {data.kinch.length === 0 ? (
          <p className="text-muted-foreground">Todavía no hay resultados.</p>
        ) : (
          <div className="overflow-x-auto rounded-xl border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-12 text-center">#</TableHead>
                  <TableHead>Competidor</TableHead>
                  <TableHead>Estado</TableHead>
                  <TableHead className="text-right">Kinch</TableHead>
                  {data.events.map((event) => (
                    <TableHead key={event.id} className="text-right">
                      <EventIcon eventId={event.id} name={event.name} />
                    </TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.kinch.map((row) => (
                  <TableRow key={row.key}>
                    <TableCell className="text-center tabular-nums">
                      {row.rank}
                    </TableCell>
                    <TableCell>
                      <Link
                        href={competitorHref(row.key)}
                        prefetch={false}
                        className="font-medium hover:underline"
                      >
                        {row.name}
                      </Link>
                    </TableCell>
                    <TableCell>
                      <LiveRegion
                        countryIso2={row.countryIso2}
                        stateId={row.stateId}
                        stateName={row.stateName}
                      />
                    </TableCell>
                    <TableCell className="text-right font-semibold tabular-nums">
                      {row.overall.toFixed(2)}
                    </TableCell>
                    {data.events.map((event) => {
                      const ratio = row.events[event.id] ?? 0;
                      return (
                        <TableCell
                          key={event.id}
                          className={cn(
                            "text-right tabular-nums",
                            kinchRatioClassName(ratio),
                          )}
                        >
                          {ratio.toFixed(1)}
                        </TableCell>
                      );
                    })}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </section>

      <section className="space-y-3">
        <div className="space-y-1">
          <h3 className="text-base font-semibold">Más récords personales</h3>
          <p className="text-sm text-muted-foreground">
            Single y average que mejoran la mejor marca anterior a la
            competencia. Una primera marca en un evento también cuenta. Solo
            competidores mexicanos con WCA ID.
          </p>
        </div>
        {data.prLeaders.length === 0 ? (
          <p className="text-muted-foreground">
            Todavía no hay récords personales en esta competencia.
          </p>
        ) : (
          <div className="overflow-x-auto rounded-xl border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Competidor</TableHead>
                  <TableHead>Estado</TableHead>
                  <TableHead className="text-right">PRs</TableHead>
                  <TableHead className="text-right">Single</TableHead>
                  <TableHead className="text-right">Average</TableHead>
                  <TableHead className="text-right">Primeras marcas</TableHead>
                  <TableHead>Eventos</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.prLeaders.map((row) => (
                  <TableRow key={row.key}>
                    <TableCell>
                      <Link
                        href={competitorHref(row.key)}
                        prefetch={false}
                        className="font-medium hover:underline"
                      >
                        {row.name}
                      </Link>
                    </TableCell>
                    <TableCell>
                      <LiveRegion
                        countryIso2={row.countryIso2}
                        stateId={row.stateId}
                        stateName={row.stateName}
                      />
                    </TableCell>
                    <TableCell className="text-right font-semibold tabular-nums">
                      {row.prs}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {row.singlePrs}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {row.averagePrs}
                    </TableCell>
                    <TableCell className="text-right tabular-nums text-muted-foreground">
                      {row.firstTimePrs}
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-wrap gap-1.5">
                        {row.eventIds.map((eventId) => (
                          <EventIcon
                            key={eventId}
                            eventId={eventId}
                            name={eventName(eventId)}
                          />
                        ))}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </section>

      {data.improvements.length > 0 ? (
        <section className="space-y-3">
          <div className="space-y-1">
            <h3 className="text-base font-semibold">Mayores mejoras</h3>
            <p className="text-sm text-muted-foreground">
              Mayor mejora porcentual sobre la marca anterior.
            </p>
          </div>
          <div className="overflow-x-auto rounded-xl border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Competidor</TableHead>
                  <TableHead>Evento</TableHead>
                  <TableHead>Tipo</TableHead>
                  <TableHead className="text-right">Antes</TableHead>
                  <TableHead className="text-right">Ahora</TableHead>
                  <TableHead className="text-right">Mejora</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.improvements.map((row) => (
                  <TableRow key={`${row.key}-${row.eventId}-${row.type}`}>
                    <TableCell>
                      <Link
                        href={competitorHref(row.key)}
                        prefetch={false}
                        className="font-medium hover:underline"
                      >
                        {row.name}
                      </Link>
                    </TableCell>
                    <TableCell>
                      <span className="inline-flex items-center gap-2">
                        <EventIcon
                          eventId={row.eventId}
                          name={eventName(row.eventId)}
                        />
                        {eventName(row.eventId)}
                      </span>
                    </TableCell>
                    <TableCell className="capitalize">{row.type}</TableCell>
                    <TableCell className="text-right tabular-nums text-muted-foreground">
                      {formatLiveResultValue(
                        row.eventId,
                        row.previous,
                        row.type,
                      )}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatLiveResultValue(row.eventId, row.value, row.type)}
                    </TableCell>
                    <TableCell className="text-right font-semibold tabular-nums">
                      {row.improvementPct.toFixed(1)}%
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </section>
      ) : null}
    </div>
  );
}
