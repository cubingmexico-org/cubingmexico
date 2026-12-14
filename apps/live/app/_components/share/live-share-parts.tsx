"use client";

import { useEffect, useState, type ReactNode } from "react";
import { shareValueColor } from "@workspace/shared/components/share-card-shell";
import { shareEventIconDataUrl } from "@workspace/shared/share-event-icon";
import { toShareImageSrc } from "@workspace/shared/share-image";
import { SHARE_THEME } from "@workspace/shared/share-themes";
import { getStateFlagUrl, resolveStateId } from "@workspace/shared/state-flags";

const tokens = SHARE_THEME;

export type ShareMedal = 1 | 2 | 3;

export type ShareValue = {
  text: string;
  /** Record tag (WR, NAR, NR, SR) shown next to the value. */
  tag?: string | null;
};

export type ShareRowData = {
  key: string;
  /** Place label shown in a medal-colored badge. */
  place?: string | null;
  medal?: ShareMedal | null;
  /** Event icon shown instead of a place. */
  eventId?: string | null;
  primary: string;
  secondary?: string | null;
  countryIso2?: string | null;
  stateId?: string | null;
  stateName?: string | null;
  values: ShareValue[];
};

export type ShareStat = {
  value: string;
  label: string;
  tone?: "default" | "gold" | "silver" | "bronze";
};

export type ShareSection = {
  title?: string;
  valueLabels?: string[];
  rows: ShareRowData[];
};

const MEDAL_TONE = { 1: "gold", 2: "silver", 3: "bronze" } as const;

/** Rasterized cubing-icons glyph; icon fonts don't survive html-to-image. */
export function ShareEventGlyph({
  eventId,
  size = 56,
}: {
  eventId?: string | null;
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

/**
 * MX with a known state → state flag; otherwise country flag (so foreigners and
 * Mexicans without a state still show a flag).
 */
export function ShareStateFlag({
  countryIso2,
  stateId,
  stateName,
  width = 56,
}: {
  countryIso2?: string | null;
  stateId?: string | null;
  stateName?: string | null;
  width?: number;
}) {
  const iso2 = countryIso2?.trim().toUpperCase() ?? "";
  const mxStateId =
    iso2 === "MX" ? resolveStateId({ stateId, stateName }) : null;
  const stateSrc = mxStateId ? getStateFlagUrl(mxStateId) : null;

  if (stateSrc) {
    const height = Math.round((width * 36) / 64);
    return (
      // eslint-disable-next-line @next/next/no-img-element -- html-to-image needs a plain img
      <img
        src={stateSrc}
        alt=""
        width={width}
        height={height}
        className="shrink-0 object-contain"
        style={{ width, height }}
      />
    );
  }

  const code = iso2.toLowerCase();
  if (code.length !== 2) return null;
  const flagSrc = toShareImageSrc(`https://flagcdn.com/w160/${code}.png`);
  if (!flagSrc) return null;
  const height = Math.round(width * 0.75);
  return (
    // eslint-disable-next-line @next/next/no-img-element -- html-to-image needs a plain img
    <img
      src={flagSrc}
      alt=""
      width={width}
      height={height}
      className="shrink-0 object-contain"
      style={{ width, height }}
    />
  );
}

function PlaceBadge({
  label,
  medal,
  size,
}: {
  label: string;
  medal?: ShareMedal | null;
  size: number;
}) {
  const color = medal
    ? shareValueColor(tokens, MEDAL_TONE[medal])
    : tokens.muted;
  return (
    <span
      className="flex shrink-0 items-center justify-center rounded-full font-display font-bold tabular-nums"
      style={{
        width: size,
        height: size,
        fontSize: Math.round(size * 0.52),
        color: medal ? "#ffffff" : tokens.ink,
        backgroundColor: medal ? color : "rgba(26, 5, 8, 0.07)",
      }}
    >
      {label}
    </span>
  );
}

export function ShareRow({
  row,
  large = false,
  valueWidth,
}: {
  row: ShareRowData;
  large?: boolean;
  valueWidth: number;
}) {
  const leadSize = large ? 96 : 68;
  const nameSize = large ? 52 : 38;
  const subSize = large ? 32 : 26;
  const valueSize = large ? 56 : 40;

  return (
    <div
      className="flex items-center gap-5 border-b pb-3"
      style={{ borderColor: tokens.accentSoft }}
    >
      <div
        className="flex shrink-0 items-center justify-center"
        style={{ width: leadSize }}
      >
        {row.eventId ? (
          <ShareEventGlyph eventId={row.eventId} size={leadSize - 12} />
        ) : (
          <PlaceBadge
            label={row.place ?? "—"}
            medal={row.medal}
            size={leadSize - 8}
          />
        )}
      </div>
      <div className="flex min-w-0 flex-1 items-center gap-4">
        <ShareStateFlag
          countryIso2={row.countryIso2}
          stateId={row.stateId}
          stateName={row.stateName}
          width={large ? 72 : 52}
        />
        <div className="min-w-0">
          <p
            className="truncate font-semibold leading-tight"
            style={{ color: tokens.ink, fontSize: nameSize }}
          >
            {row.primary}
          </p>
          {row.secondary ? (
            <p
              className="truncate leading-snug"
              style={{ color: tokens.muted, fontSize: subSize }}
            >
              {row.secondary}
            </p>
          ) : null}
        </div>
      </div>
      {row.values.map((value, index) => (
        <div
          key={index}
          className="shrink-0 text-right"
          style={{ width: valueWidth }}
        >
          <p
            className="font-display font-bold leading-none tabular-nums"
            style={{
              color: row.medal
                ? shareValueColor(tokens, MEDAL_TONE[row.medal])
                : tokens.accent,
              fontSize: valueSize,
            }}
          >
            {value.text}
          </p>
          {value.tag ? (
            <p
              className="mt-1 font-semibold leading-none"
              style={{ color: tokens.muted, fontSize: subSize }}
            >
              {value.tag}
            </p>
          ) : null}
        </div>
      ))}
    </div>
  );
}

export function ShareSectionBlock({
  section,
  large,
}: {
  section: ShareSection;
  large?: boolean;
}) {
  const columns = Math.max(0, ...section.rows.map((row) => row.values.length));
  const valueWidth = large ? 230 : columns > 1 ? 210 : 260;

  return (
    <div className="w-full space-y-3">
      {section.title || section.valueLabels?.length ? (
        <div className="flex items-end gap-5">
          <p
            className="min-w-0 flex-1 text-[32px] font-semibold uppercase tracking-[0.12em]"
            style={{ color: tokens.muted }}
          >
            {section.title}
          </p>
          {section.valueLabels?.map((label) => (
            <p
              key={label}
              className="shrink-0 text-right text-[28px] font-semibold uppercase tracking-[0.1em]"
              style={{ color: tokens.faint, width: valueWidth }}
            >
              {label}
            </p>
          ))}
        </div>
      ) : null}
      <div className="space-y-3">
        {section.rows.map((row) => (
          <ShareRow
            key={row.key}
            row={row}
            large={large}
            valueWidth={valueWidth}
          />
        ))}
      </div>
    </div>
  );
}

export function ShareStatGrid({ stats }: { stats: ShareStat[] }) {
  const columns = stats.length === 3 ? 3 : stats.length === 1 ? 1 : 2;
  return (
    <div
      className="grid w-full gap-x-8 gap-y-6"
      style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}
    >
      {stats.map((stat) => (
        <div
          key={stat.label}
          className="flex flex-col items-center gap-1 px-2 text-center"
        >
          <p
            className="font-display text-[84px] font-bold leading-none tabular-nums"
            style={{ color: shareValueColor(tokens, stat.tone) }}
          >
            {stat.value}
          </p>
          <p
            className="text-[32px] font-semibold leading-tight"
            style={{ color: tokens.ink }}
          >
            {stat.label}
          </p>
        </div>
      ))}
    </div>
  );
}

export function ShareHeading({
  eventId,
  title,
  caption,
}: {
  eventId?: string | null;
  title: string;
  caption?: string | null;
}) {
  return (
    <div className="flex flex-col items-center gap-3 text-center">
      <div className="flex items-center justify-center gap-5">
        {eventId ? <ShareEventGlyph eventId={eventId} size={96} /> : null}
        <p
          className="font-display text-[84px] font-bold leading-[1.05]"
          style={{ color: tokens.ink }}
        >
          {title}
        </p>
      </div>
      {caption ? (
        <p className="text-[36px]" style={{ color: tokens.muted }}>
          {caption}
        </p>
      ) : null}
    </div>
  );
}

export function ShareBody({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-10 overflow-hidden py-4">
      {children}
    </div>
  );
}
