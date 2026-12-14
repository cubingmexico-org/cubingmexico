"use client";

import { forwardRef } from "react";
import { groupKindLabel } from "@/lib/groups";
import {
  shareValueColor,
  SummaryShareCardShell,
} from "../../../../_components/summary-share-card-shell";
import { SHARE_THEME } from "../../../../_lib/share-themes";
import { teamInitials } from "../../../../_lib/format";
import type { GroupShareCardData } from "../_lib/share-highlights";

type Props = {
  data: GroupShareCardData;
};

export const CommunitySummaryShareCard = forwardRef<HTMLDivElement, Props>(
  function CommunitySummaryShareCard({ data }, ref) {
    const tokens = SHARE_THEME;
    const { name, groupId, kind, regionLabel, image, year, highlights } = data;
    const initials = teamInitials(name, groupId.slice(0, 3));
    const rows = Math.max(1, Math.ceil(highlights.length / 2));
    const dense = highlights.length > 8;
    const subtitle = `Resumen ${kind === "community" ? "de la comunidad" : "del patrocinador"}`;

    return (
      <SummaryShareCardShell ref={ref} subtitle={subtitle}>
        <div className="mt-6 shrink-0 space-y-2 text-center">
          <div className="mx-auto flex size-32 items-center justify-center overflow-hidden rounded-full border-4 border-white/80 bg-white shadow-md">
            {image ? (
              // eslint-disable-next-line @next/next/no-img-element -- html-to-image capture needs a plain img
              <img
                src={image}
                alt=""
                width={128}
                height={128}
                className="size-full object-cover"
              />
            ) : (
              <span
                className="font-display text-[40px] font-bold"
                style={{ color: tokens.accent }}
              >
                {initials}
              </span>
            )}
          </div>
          <h1
            className="px-2 font-display text-[52px] font-bold leading-[1.1] tracking-tight"
            style={{ color: tokens.ink }}
          >
            {name}
          </h1>
          <p
            className="font-display text-[44px] font-semibold leading-none"
            style={{ color: tokens.accent }}
          >
            {year}
          </p>
          <p
            className="text-[28px] font-medium tracking-wide"
            style={{ color: tokens.muted }}
          >
            {regionLabel ?? groupKindLabel(kind)}
          </p>
        </div>

        <div
          className="mt-6 grid min-h-0 flex-1 grid-cols-2 content-center gap-x-10 gap-y-5"
          style={{
            gridTemplateRows: `repeat(${rows}, minmax(0, 1fr))`,
          }}
        >
          {highlights.map((h) => (
            <div
              key={h.id}
              className="flex h-full flex-col items-center justify-center gap-2 px-1 text-center"
            >
              <p
                className={`font-display font-bold leading-none tabular-nums ${
                  dense ? "text-[68px]" : "text-[80px]"
                }`}
                style={{ color: shareValueColor(tokens, h.tone) }}
              >
                {h.value}
              </p>
              <p
                className={`font-semibold leading-tight ${
                  dense ? "text-[34px]" : "text-[38px]"
                }`}
                style={{ color: tokens.ink }}
              >
                {h.label}
              </p>
              {h.detail ? (
                <p
                  className={`line-clamp-2 max-w-[460px] leading-snug ${
                    dense ? "text-[26px]" : "text-[28px]"
                  }`}
                  style={{ color: tokens.muted }}
                >
                  {h.detail}
                </p>
              ) : null}
            </div>
          ))}
        </div>
      </SummaryShareCardShell>
    );
  },
);
