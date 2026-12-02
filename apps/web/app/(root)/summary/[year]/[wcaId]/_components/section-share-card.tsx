"use client";

import { forwardRef, useEffect, useState, type ReactNode } from "react";
import {
  shareValueColor,
  SummaryShareCardShell,
} from "../../../_components/summary-share-card-shell";
import { formatInt } from "../../../_lib/share-types";
import { SHARE_THEME } from "../../../_lib/share-themes";
import { shareEventIconDataUrl } from "../../../_lib/share-event-icon";
import { getStateFlagUrl, resolveStateId } from "@/lib/state-flags";
import { formatAttemptValue } from "@/lib/utils";
import { championshipLabel } from "../../../_lib/format";
import {
  formatMedalLine,
  sectionShareSubtitle,
  type SectionSharePayload,
  type SectionSharePerson,
} from "../_lib/section-share";
import { shortPersonName } from "../_lib/share-highlights";

type Props = {
  person: SectionSharePerson;
  payload: SectionSharePayload;
};

const tokens = SHARE_THEME;

/** Rasterized cubing-icons glyph — icon fonts don't survive html-to-image. */
function EventGlyph({
  eventId,
  size = 48,
}: {
  eventId?: string;
  size?: number;
}) {
  const [src, setSrc] = useState<string | null>(null);

  useEffect(() => {
    if (!eventId) {
      setSrc(null);
      return;
    }
    let cancelled = false;
    void shareEventIconDataUrl(eventId, size, tokens.ink).then((url) => {
      if (!cancelled) setSrc(url);
    });
    return () => {
      cancelled = true;
    };
  }, [eventId, size]);

  if (!eventId) return null;
  if (!src) {
    return (
      <span
        data-share-event-icon="pending"
        className="shrink-0"
        style={{ width: size, height: size }}
        aria-hidden
      />
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element -- html-to-image needs a plain img
    <img
      data-share-event-icon="ready"
      src={src}
      alt=""
      width={size}
      height={size}
      className="shrink-0"
      style={{ width: size, height: size }}
    />
  );
}

function StateGlyph({
  stateId,
  stateName,
}: {
  stateId?: string | null;
  stateName?: string | null;
}) {
  const id = resolveStateId({ stateId, stateName });
  const src = id ? getStateFlagUrl(id) : null;
  if (!src) return null;
  // Flags are ~7:4 — keep width readable in the story canvas.
  return (
    // eslint-disable-next-line @next/next/no-img-element -- html-to-image needs a plain img
    <img
      src={src}
      alt=""
      width={64}
      height={36}
      className="shrink-0 object-contain"
      style={{ width: 64, height: 36 }}
    />
  );
}

function MedalTile({
  value,
  label,
  tone,
}: {
  value: number;
  label: string;
  tone: "gold" | "silver" | "bronze";
}) {
  return (
    <div className="flex flex-col items-center gap-2 text-center">
      <p
        className="font-display text-[96px] font-bold leading-none tabular-nums"
        style={{ color: shareValueColor(tokens, tone) }}
      >
        {formatInt(value)}
      </p>
      <p
        className="text-[34px] font-semibold uppercase tracking-wide"
        style={{ color: tokens.ink }}
      >
        {label}
      </p>
    </div>
  );
}

function StatTile({
  value,
  label,
  detail,
}: {
  value: string;
  label: string;
  detail?: string | null;
}) {
  return (
    <div className="flex flex-col items-center gap-2 px-2 text-center">
      <p
        className="font-display text-[80px] font-bold leading-none tabular-nums"
        style={{ color: tokens.accent }}
      >
        {value}
      </p>
      <p
        className="text-[36px] font-semibold leading-tight"
        style={{ color: tokens.ink }}
      >
        {label}
      </p>
      {detail ? (
        <p className="text-[28px] leading-snug" style={{ color: tokens.muted }}>
          {detail}
        </p>
      ) : null}
    </div>
  );
}

function ListBlock({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <div className="w-full max-w-[940px] space-y-4">
      <p
        className="text-center text-[34px] font-semibold uppercase tracking-[0.12em]"
        style={{ color: tokens.muted }}
      >
        {title}
      </p>
      <div className="space-y-3">{children}</div>
    </div>
  );
}

function ListRow({
  left,
  right,
  detail,
  eventId,
  stateId,
  stateName,
}: {
  left: string;
  right: string;
  detail?: string | null;
  eventId?: string;
  stateId?: string | null;
  stateName?: string | null;
}) {
  return (
    <div
      className="flex items-center justify-between gap-5 border-b pb-3"
      style={{ borderColor: tokens.accentSoft }}
    >
      <div className="flex min-w-0 items-center gap-4 text-left">
        <EventGlyph eventId={eventId} />
        <StateGlyph stateId={stateId} stateName={stateName ?? left} />
        <div className="min-w-0">
          <p
            className="truncate text-[40px] font-semibold leading-tight"
            style={{ color: tokens.ink }}
          >
            {left}
          </p>
          {detail ? (
            <p
              className="text-[28px] leading-snug"
              style={{ color: tokens.muted }}
            >
              {detail}
            </p>
          ) : null}
        </div>
      </div>
      <p
        className="shrink-0 font-display text-[48px] font-bold tabular-nums"
        style={{ color: tokens.accent }}
      >
        {right}
      </p>
    </div>
  );
}

function SectionBody({ payload }: { payload: SectionSharePayload }) {
  switch (payload.kind) {
    case "podiums":
      return (
        <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-8 py-2">
          <div className="space-y-2 text-center">
            <p
              className="font-display text-[148px] font-bold leading-none tabular-nums"
              style={{ color: shareValueColor(tokens, "gold") }}
            >
              {formatInt(payload.total)}
            </p>
            <p
              className="text-[48px] font-semibold"
              style={{ color: tokens.ink }}
            >
              {payload.total === 1 ? "Podio" : "Podios"}
            </p>
            <p className="text-[34px]" style={{ color: tokens.muted }}>
              en {formatInt(payload.events)}{" "}
              {payload.events === 1 ? "evento" : "eventos"}
            </p>
          </div>

          <div className="grid w-full max-w-[920px] grid-cols-3 gap-6">
            <MedalTile value={payload.gold} label="Oro" tone="gold" />
            <MedalTile value={payload.silver} label="Plata" tone="silver" />
            <MedalTile value={payload.bronze} label="Bronce" tone="bronze" />
          </div>

          {payload.championshipTotal != null &&
          payload.championshipTotal > 0 ? (
            <p className="text-[32px]" style={{ color: tokens.muted }}>
              {[
                `${formatInt(payload.championshipTotal)} en campeonatos`,
                payload.championshipMx
                  ? `${formatInt(payload.championshipMx)} MX`
                  : null,
                payload.championshipNac
                  ? `${formatInt(payload.championshipNac)} NAC`
                  : null,
                payload.championshipWorld
                  ? `${formatInt(payload.championshipWorld)} mundial`
                  : null,
              ]
                .filter(Boolean)
                .join(" · ")}
            </p>
          ) : null}

          {payload.topEvents.length > 0 ? (
            <ListBlock title="Por evento">
              {payload.topEvents.map((row) => (
                <ListRow
                  key={row.eventId}
                  left={row.eventName}
                  eventId={row.eventId}
                  right={formatInt(row.gold + row.silver + row.bronze)}
                  detail={formatMedalLine(row)}
                />
              ))}
            </ListBlock>
          ) : null}
        </div>
      );

    case "championship":
      return (
        <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-8 py-2">
          <div className="space-y-2 text-center">
            <p
              className="font-display text-[148px] font-bold leading-none tabular-nums"
              style={{ color: shareValueColor(tokens, "gold") }}
            >
              {formatInt(payload.total)}
            </p>
            <p
              className="text-[48px] font-semibold"
              style={{ color: tokens.ink }}
            >
              Podios de campeonato
            </p>
          </div>
          <div className="grid w-full max-w-[920px] grid-cols-3 gap-6">
            <StatTile value={formatInt(payload.mx)} label="Nacional" />
            <StatTile value={formatInt(payload.nac)} label="NAC" />
            <StatTile value={formatInt(payload.world)} label="Mundial" />
          </div>
          {payload.rows.length > 0 ? (
            <ListBlock title="Detalle">
              {payload.rows.slice(0, 7).map((row, index) => (
                <ListRow
                  key={`${row.competitionName}-${row.eventId}-${index}`}
                  left={row.eventName}
                  eventId={row.eventId}
                  right={`${row.position}º`}
                  detail={`${championshipLabel(row.championshipType)} · ${row.competitionName}`}
                />
              ))}
            </ListBlock>
          ) : null}
        </div>
      );

    case "prs": {
      const best = payload.bestImprovement;
      return (
        <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-8 py-2">
          <div className="space-y-2 text-center">
            <p
              className="font-display text-[148px] font-bold leading-none tabular-nums"
              style={{ color: tokens.accent }}
            >
              {formatInt(payload.totalBreaks)}
            </p>
            <p
              className="text-[48px] font-semibold"
              style={{ color: tokens.ink }}
            >
              Récords personales
            </p>
            <p className="text-[34px]" style={{ color: tokens.muted }}>
              en {formatInt(payload.events)}{" "}
              {payload.events === 1 ? "evento" : "eventos"}
            </p>
          </div>

          <div className="grid w-full max-w-[920px] grid-cols-2 gap-8">
            <StatTile value={formatInt(payload.singleBreaks)} label="Singles" />
            <StatTile
              value={formatInt(payload.averageBreaks)}
              label="Averages"
            />
          </div>

          {best ? (
            <div className="flex items-center gap-5 text-center">
              <EventGlyph eventId={best.eventId} />
              <div className="space-y-1">
                <p
                  className="text-[30px] font-semibold uppercase tracking-[0.12em]"
                  style={{ color: tokens.muted }}
                >
                  Mejor mejora
                </p>
                <p
                  className="font-display text-[72px] font-bold leading-none tabular-nums"
                  style={{ color: tokens.accent }}
                >
                  {formatAttemptValue(
                    best.eventId,
                    best.improvement,
                    best.type,
                  ) ?? formatInt(best.improvement)}
                </p>
                <p className="text-[34px]" style={{ color: tokens.ink }}>
                  {best.eventName} · {best.type} ·{" "}
                  {best.improvementPercent.toFixed(1)}%
                </p>
              </div>
            </div>
          ) : null}

          {payload.topImprovements.length > 0 ? (
            <ListBlock title="Mejores mejoras">
              {payload.topImprovements.map((row) => (
                <ListRow
                  key={`${row.eventId}-${row.type}`}
                  left={row.eventName}
                  eventId={row.eventId}
                  right={
                    formatAttemptValue(
                      row.eventId,
                      row.improvement,
                      row.type,
                    ) ?? formatInt(row.improvement)
                  }
                  detail={`${row.type} · ${row.improvementPercent.toFixed(1)}%`}
                />
              ))}
            </ListBlock>
          ) : payload.topEvents.length > 0 ? (
            <ListBlock title="Más mejoras">
              {payload.topEvents.map((row) => (
                <ListRow
                  key={`${row.eventId ?? row.name}`}
                  left={row.name}
                  eventId={row.eventId}
                  right={formatInt(row.count)}
                />
              ))}
            </ListBlock>
          ) : null}
        </div>
      );
    }

    case "records": {
      const total = payload.wr + payload.nar + payload.nr + payload.sr;
      return (
        <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-8 py-2">
          <div className="space-y-2 text-center">
            <p
              className="font-display text-[148px] font-bold leading-none tabular-nums"
              style={{ color: tokens.accent }}
            >
              {formatInt(total)}
            </p>
            <p
              className="text-[48px] font-semibold"
              style={{ color: tokens.ink }}
            >
              {total === 1 ? "Récord" : "Récords"}
            </p>
          </div>

          <div className="grid w-full max-w-[920px] grid-cols-2 gap-x-8 gap-y-8">
            <StatTile value={formatInt(payload.wr)} label="WR" />
            <StatTile value={formatInt(payload.nar)} label="NAR" />
            <StatTile value={formatInt(payload.nr)} label="NR" />
            <StatTile value={formatInt(payload.sr)} label="SR" />
          </div>

          {payload.topSrEvents.length > 0 ? (
            <ListBlock title="SR por evento">
              {payload.topSrEvents.map((row) => (
                <ListRow
                  key={`${row.eventId ?? row.name}`}
                  left={row.name}
                  eventId={row.eventId}
                  right={formatInt(row.count)}
                />
              ))}
            </ListBlock>
          ) : null}
        </div>
      );
    }

    case "solves": {
      const rate =
        payload.totalAttempts > 0
          ? Math.round((payload.totalSolves / payload.totalAttempts) * 100)
          : 0;
      return (
        <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-8 py-2">
          <div className="space-y-2 text-center">
            <p
              className="font-display text-[148px] font-bold leading-none tabular-nums"
              style={{ color: tokens.accent }}
            >
              {formatInt(payload.totalSolves)}
            </p>
            <p
              className="text-[48px] font-semibold"
              style={{ color: tokens.ink }}
            >
              Resoluciones
            </p>
          </div>

          <div className="grid w-full max-w-[920px] grid-cols-2 gap-8">
            <StatTile
              value={formatInt(payload.totalAttempts)}
              label="Intentos"
            />
            <StatTile value={`${rate}%`} label="Éxito" />
          </div>

          {payload.topEvents.length > 0 ? (
            <ListBlock title="Por evento">
              {payload.topEvents.map((row) => (
                <ListRow
                  key={`${row.eventId ?? row.name}`}
                  left={row.name}
                  eventId={row.eventId}
                  right={formatInt(row.count)}
                />
              ))}
            </ListBlock>
          ) : null}
        </div>
      );
    }

    case "streak":
      return (
        <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-8 py-2">
          <div className="space-y-2 text-center">
            <p
              className="font-display text-[148px] font-bold leading-none tabular-nums"
              style={{ color: tokens.accent }}
            >
              {formatInt(payload.length)}
            </p>
            <p
              className="text-[48px] font-semibold"
              style={{ color: tokens.ink }}
            >
              {payload.length === 1 ? "Competencia" : "Competencias"}
            </p>
            <p className="text-[34px]" style={{ color: tokens.muted }}>
              racha con PR
            </p>
          </div>
          {payload.competitions.length > 0 ? (
            <ListBlock title="La racha">
              {payload.competitions.slice(0, 8).map((comp, index) => (
                <ListRow
                  key={`${comp.name}-${index}`}
                  left={comp.name}
                  right={`${index + 1}`}
                  detail={comp.date}
                />
              ))}
            </ListBlock>
          ) : null}
        </div>
      );

    case "travel":
      return (
        <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-8 py-2">
          <div className="grid w-full max-w-[920px] grid-cols-2 gap-8">
            {payload.stateCount > 0 ? (
              <StatTile
                value={formatInt(payload.stateCount)}
                label={payload.stateCount === 1 ? "Estado" : "Estados"}
                detail={
                  payload.firstTimeStates > 0
                    ? `${formatInt(payload.firstTimeStates)} nuevos`
                    : null
                }
              />
            ) : null}
            {payload.travelKm != null && payload.travelKm > 0 ? (
              <StatTile
                value={formatInt(Math.round(payload.travelKm))}
                label="Kilómetros"
                detail="línea recta"
              />
            ) : null}
          </div>

          {payload.firstTime.length > 0 ? (
            <div className="max-w-[920px] space-y-4 text-center">
              <p
                className="text-[30px] font-semibold uppercase tracking-[0.12em]"
                style={{ color: tokens.muted }}
              >
                Primera vez
              </p>
              <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-3">
                {payload.firstTime.map((state) => (
                  <span
                    key={state.stateId}
                    className="inline-flex items-center gap-3 text-[36px] font-semibold"
                    style={{ color: tokens.ink }}
                  >
                    <StateGlyph
                      stateId={state.stateId}
                      stateName={state.stateName}
                    />
                    {state.stateName}
                  </span>
                ))}
              </div>
            </div>
          ) : null}

          {payload.topStates.length > 0 ? (
            <ListBlock title="Más visitas">
              {payload.topStates.map((row) => (
                <ListRow
                  key={row.name}
                  left={row.name}
                  stateId={row.stateId}
                  stateName={row.name}
                  right={formatInt(row.count)}
                />
              ))}
            </ListBlock>
          ) : null}
        </div>
      );

    case "cubers":
      return (
        <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-8 py-2">
          <div className="space-y-2 text-center">
            <p
              className="font-display text-[148px] font-bold leading-none tabular-nums"
              style={{ color: tokens.accent }}
            >
              {formatInt(payload.total)}
            </p>
            <p
              className="text-[48px] font-semibold"
              style={{ color: tokens.ink }}
            >
              Cuberos
            </p>
            <p className="text-[34px]" style={{ color: tokens.muted }}>
              {formatInt(payload.repeated)} coincidieron más de una vez
            </p>
          </div>

          {payload.companions.length > 0 ? (
            <ListBlock title="Más veces juntos">
              {payload.companions.map((row) => (
                <ListRow
                  key={row.name}
                  left={shortPersonName(row.name)}
                  right={formatInt(row.count)}
                />
              ))}
            </ListBlock>
          ) : null}
        </div>
      );

    case "kinch": {
      const delta = payload.kinchAfter - payload.kinchBefore;
      return (
        <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-12 py-2">
          <div className="space-y-3 text-center">
            <p
              className="font-display text-[148px] font-bold leading-none tabular-nums"
              style={{ color: tokens.accent }}
            >
              {payload.kinchAfter.toFixed(1)}
            </p>
            <p
              className="text-[48px] font-semibold"
              style={{ color: tokens.ink }}
            >
              Kinch
            </p>
            <p className="text-[36px]" style={{ color: tokens.muted }}>
              {payload.kinchBefore.toFixed(1)} → {payload.kinchAfter.toFixed(1)}
              {delta !== 0
                ? ` (${delta > 0 ? "+" : ""}${delta.toFixed(1)})`
                : ""}
            </p>
          </div>

          <div className="grid w-full max-w-[920px] grid-cols-2 gap-10">
            <StatTile
              value={formatInt(payload.sorSingleAfter)}
              label="SoR single"
              detail={`desde ${formatInt(payload.sorSingleBefore)}`}
            />
            <StatTile
              value={formatInt(payload.sorAverageAfter)}
              label="SoR average"
              detail={`desde ${formatInt(payload.sorAverageBefore)}`}
            />
          </div>
        </div>
      );
    }

    case "mollerz": {
      const upgraded =
        payload.tierBefore != null &&
        payload.tierAfter != null &&
        payload.tierBefore !== payload.tierAfter;
      return (
        <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-10 py-2">
          <div className="space-y-3 text-center">
            <p
              className="font-display text-[132px] font-bold leading-none"
              style={{ color: shareValueColor(tokens, "gold") }}
            >
              {payload.tierAfter ?? "—"}
            </p>
            <p
              className="text-[48px] font-semibold"
              style={{ color: tokens.ink }}
            >
              Mollerz
            </p>
            <p className="text-[36px]" style={{ color: tokens.muted }}>
              {upgraded
                ? `${payload.tierBefore} → ${payload.tierAfter}`
                : payload.tierBefore
                  ? "Sin cambio de nivel"
                  : "Nivel del año"}
            </p>
          </div>

          <div className="grid w-full max-w-[920px] grid-cols-2 gap-x-8 gap-y-8">
            <StatTile
              value={`${payload.speedAveragesAfter}/12`}
              label="Averages speed"
            />
            <StatTile
              value={`${payload.bldFmcMeansAfter}/4`}
              label="Means BLD/FMC"
            />
            <StatTile
              value={formatInt(payload.eventsWonAfter)}
              label="Eventos ganados"
            />
            <StatTile
              value={
                payload.hasWorldRecord || payload.hasWorldChampionshipPodium
                  ? "Sí"
                  : "No"
              }
              label="WR / podio WC"
              detail={
                [
                  payload.hasWorldRecord ? "WR" : null,
                  payload.hasWorldChampionshipPodium ? "podio mundial" : null,
                ]
                  .filter(Boolean)
                  .join(" · ") || "sin WR ni podio WC"
              }
            />
          </div>
        </div>
      );
    }

    case "nemesis": {
      const afterLabel = payload.after == null ? "—" : formatInt(payload.after);
      const beforeLabel =
        payload.before == null ? "—" : formatInt(payload.before);
      return (
        <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-12 py-2">
          <div className="grid w-full max-w-[920px] grid-cols-2 gap-10">
            <StatTile value={beforeLabel} label="Inicio del año" />
            <StatTile
              value={afterLabel}
              label="Cierre del año"
              detail={
                payload.after === 0
                  ? "Sin némesis"
                  : payload.slotCountAfter > 0
                    ? `${formatInt(payload.slotCountAfter)} slots`
                    : null
              }
            />
          </div>
          {payload.before != null &&
          payload.after != null &&
          payload.before !== payload.after ? (
            <p
              className="text-[44px] font-semibold"
              style={{ color: tokens.ink }}
            >
              {payload.after < payload.before ? "Bajó" : "Subió"}{" "}
              {formatInt(Math.abs(payload.after - payload.before))} némesis
            </p>
          ) : null}
        </div>
      );
    }

    case "firsts": {
      const items = [
        payload.isDebutYear ? "Debut en competencias WCA" : null,
        payload.isFirstPodiumYear ? "Primer podio oficial" : null,
      ].filter(Boolean) as string[];
      return (
        <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-10 py-2">
          <div className="space-y-3 text-center">
            <p
              className="font-display text-[120px] font-bold leading-none"
              style={{ color: tokens.accent }}
            >
              {payload.year}
            </p>
            <p
              className="text-[48px] font-semibold"
              style={{ color: tokens.ink }}
            >
              Primeras veces
            </p>
          </div>
          <div className="w-full max-w-[860px] space-y-5">
            {items.map((item) => (
              <p
                key={item}
                className="rounded-2xl px-8 py-6 text-center text-[44px] font-semibold"
                style={{
                  color: tokens.ink,
                  backgroundColor: "rgba(180, 83, 9, 0.08)",
                }}
              >
                {item}
              </p>
            ))}
          </div>
        </div>
      );
    }

    case "staff":
      return (
        <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-8 py-2">
          <div className="grid w-full max-w-[920px] grid-cols-2 gap-8">
            <StatTile
              value={formatInt(payload.organized)}
              label="Organizadas"
            />
            <StatTile value={formatInt(payload.delegated)} label="Delegadas" />
          </div>
          {payload.competitions.length > 0 ? (
            <ListBlock title="Competencias">
              {payload.competitions.slice(0, 8).map((comp, index) => (
                <ListRow
                  key={`${comp.name}-${index}`}
                  left={comp.name}
                  stateId={comp.stateId}
                  stateName={comp.stateName}
                  right={comp.role === "organizador" ? "Org." : "Del."}
                  detail={comp.stateName ?? undefined}
                />
              ))}
            </ListBlock>
          ) : null}
        </div>
      );

    case "goals":
      return (
        <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-8 py-2">
          <div className="space-y-2 text-center">
            <p
              className="font-display text-[132px] font-bold leading-none tabular-nums"
              style={{ color: tokens.accent }}
            >
              {formatInt(payload.achieved)}/{formatInt(payload.total)}
            </p>
            <p
              className="text-[48px] font-semibold"
              style={{ color: tokens.ink }}
            >
              Metas cumplidas
            </p>
          </div>

          {payload.items.length > 0 ? (
            <ListBlock title="Detalle">
              {payload.items.slice(0, 8).map((item) => (
                <ListRow
                  key={item.label}
                  left={item.label}
                  right={item.achieved ? "✓" : "—"}
                />
              ))}
            </ListBlock>
          ) : null}
        </div>
      );
  }
}

export const SectionShareCard = forwardRef<HTMLDivElement, Props>(
  function SectionShareCard({ person, payload }, ref) {
    return (
      <SummaryShareCardShell
        ref={ref}
        subtitle={sectionShareSubtitle(payload.kind)}
        eyebrow={`${person.name} · ${person.year}`}
      >
        <SectionBody payload={payload} />
      </SummaryShareCardShell>
    );
  },
);
