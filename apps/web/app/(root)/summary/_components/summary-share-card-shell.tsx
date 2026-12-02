"use client";

import { forwardRef, type ReactNode } from "react";
import { CubingMexico } from "@workspace/icons";
import { cn } from "@workspace/ui/lib/utils";
import { SHARE_CARD_SIZE } from "../_lib/share-types";
import { SHARE_THEME, type ShareThemeTokens } from "../_lib/share-themes";

/** @deprecated Prefer SHARE_CARD_SIZE */
export const CARD_WIDTH = SHARE_CARD_SIZE.width;
/** @deprecated Prefer SHARE_CARD_SIZE */
export const CARD_HEIGHT = SHARE_CARD_SIZE.height;

export function shareValueColor(
  tokens: ShareThemeTokens,
  tone: "default" | "gold" | "silver" | "bronze" | undefined,
): string {
  switch (tone) {
    case "gold":
      return tokens.valueGold;
    case "silver":
      return tokens.valueSilver;
    case "bronze":
      return tokens.valueBronze;
    default:
      return tokens.valueDefault;
  }
}

type Props = {
  subtitle: string;
  children: ReactNode;
  eyebrow?: ReactNode;
  cardDataAttr?: string;
};

export const SummaryShareCardShell = forwardRef<HTMLDivElement, Props>(
  function SummaryShareCardShell(
    { subtitle, children, eyebrow, cardDataAttr = "data-summary-share-card" },
    ref,
  ) {
    const { width, height } = SHARE_CARD_SIZE;
    const tokens = SHARE_THEME;

    return (
      <div
        ref={ref}
        {...{ [cardDataAttr]: true }}
        style={{ width, height, backgroundColor: tokens.bg, color: tokens.ink }}
        className="relative flex flex-col overflow-hidden"
      >
        <div aria-hidden className="pointer-events-none absolute inset-0">
          <div
            className="absolute inset-0"
            style={{ background: tokens.bgLayers }}
          />
          <div
            className="absolute inset-0"
            style={{
              opacity: tokens.hatchOpacity,
              backgroundImage: `
                linear-gradient(135deg, ${tokens.hatch} 1.5px, transparent 1.5px),
                linear-gradient(225deg, ${tokens.hatch} 1.5px, transparent 1.5px)
              `,
              backgroundSize: "72px 72px",
              backgroundPosition: "0 0, 36px 0",
            }}
          />
          <CubingMexico
            className="absolute -right-24 -bottom-16 size-180 opacity-[0.045]"
            style={{ color: tokens.watermark }}
          />
          <div
            className="absolute inset-0"
            style={{ background: tokens.vignette }}
          />
          <div
            className="absolute inset-x-0 top-0 h-3"
            style={{ background: tokens.bar }}
          />
        </div>

        <div className="relative z-10 flex h-full flex-col px-14 pt-14 pb-10">
          <header className="flex shrink-0 flex-col items-center text-center">
            <div className="flex items-center justify-center gap-4">
              <CubingMexico
                className="size-20 shrink-0"
                style={{ color: tokens.ink }}
                aria-hidden
              />
              <p
                className="font-display text-[48px] font-semibold uppercase tracking-[0.14em]"
                style={{ color: tokens.ink }}
              >
                Cubing México
              </p>
            </div>
            <p
              className="mt-2 text-[36px] leading-tight"
              style={{ color: tokens.muted }}
            >
              {subtitle}
            </p>
            {eyebrow ? (
              <div
                className="mt-2 text-[30px] font-medium leading-tight"
                style={{ color: tokens.faint }}
              >
                {eyebrow}
              </div>
            ) : null}
          </header>

          <div className={cn("flex min-h-0 flex-1 flex-col")}>{children}</div>

          <footer className="mt-6 shrink-0 space-y-1 text-center">
            <p
              className="text-[36px] font-medium tracking-wide"
              style={{ color: tokens.muted }}
            >
              @cubingmexico
            </p>
            <p
              className="text-[30px] font-medium tracking-wide"
              style={{ color: tokens.faint }}
            >
              cubingmexico.net
            </p>
          </footer>
        </div>
      </div>
    );
  },
);
