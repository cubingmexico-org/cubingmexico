"use client";

import { forwardRef, type ReactNode } from "react";
import { SummaryShareCardShell } from "@workspace/shared/components/share-card-shell";
import {
  ShareBody,
  ShareHeading,
  ShareSectionBlock,
  ShareStatGrid,
  type ShareSection,
  type ShareStat,
} from "./live-share-parts";

export type LiveShareCardProps = {
  /** Card kind shown under the brand, e.g. "Resultados en vivo". */
  subtitle: string;
  competitionName: string;
  heading?: {
    eventId?: string | null;
    title: string;
    caption?: string | null;
  };
  /** Custom block above the stats and sections (e.g. competitor avatar). */
  hero?: ReactNode;
  stats?: ShareStat[];
  sections?: ShareSection[];
  large?: boolean;
};

/** One configurable card used by every live share (round, podium, records...). */
export const LiveShareCard = forwardRef<HTMLDivElement, LiveShareCardProps>(
  function LiveShareCard(
    { subtitle, competitionName, heading, hero, stats, sections, large },
    ref,
  ) {
    return (
      <SummaryShareCardShell
        ref={ref}
        subtitle={subtitle}
        eyebrow={competitionName}
        cardDataAttr="data-live-share-card"
      >
        <ShareBody>
          {heading ? <ShareHeading {...heading} /> : null}
          {hero}
          {stats && stats.length > 0 ? <ShareStatGrid stats={stats} /> : null}
          {sections?.map((section, index) => (
            <ShareSectionBlock
              key={section.title ?? index}
              section={section}
              large={large}
            />
          ))}
        </ShareBody>
      </SummaryShareCardShell>
    );
  },
);
