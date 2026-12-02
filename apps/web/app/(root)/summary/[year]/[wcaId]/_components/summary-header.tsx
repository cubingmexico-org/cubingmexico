import Link from "next/link";
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@workspace/ui/components/avatar";
import type { CcYearSummary } from "@/lib/cubing-contests";
import { Stat } from "../../../_components/summary-stat";
import { SummaryYearNav } from "../../../_components/summary-year-nav";
import { formatSummaryDate, personInitials } from "../../../_lib/format";
import { toShareImageSrc } from "../../../_lib/share-image";
import { buildShareHighlightSource } from "../_lib/build-share-source";
import type { AnnualSummary } from "../_lib/queries";
import { buildShareCardData } from "../_lib/share-highlights";
import { SummaryShareButton } from "./summary-share-button";

export function SummaryHeader({
  summary,
  avatarUrl,
  unofficial,
  goals,
}: {
  summary: AnnualSummary;
  avatarUrl?: string | null;
  unofficial?: CcYearSummary | null;
  goals?: { achieved: number; total: number } | null;
}) {
  const {
    person,
    year,
    availableYears,
    competitionCount,
    roundCount,
    eventCount,
    firstCompetitionDate,
    lastCompetitionDate,
  } = summary;

  const displayName = person.name ?? person.wcaId;

  const shareData = buildShareCardData({
    name: displayName,
    wcaId: person.wcaId,
    year,
    avatarUrl: toShareImageSrc(avatarUrl),
    source: buildShareHighlightSource(summary, {
      unofficial,
      goals: goals ?? null,
    }),
  });

  return (
    <div className="min-w-0 space-y-3 text-center">
      <Link
        href={`/persons/${person.wcaId}`}
        prefetch={false}
        className="mx-auto inline-flex"
        aria-label={`Ver perfil de ${displayName}`}
      >
        <Avatar className="size-20 sm:size-24 border-2 border-border shadow-sm">
          <AvatarImage src={avatarUrl ?? undefined} alt={displayName} />
          <AvatarFallback className="text-lg font-semibold">
            {personInitials(displayName, person.wcaId)}
          </AvatarFallback>
        </Avatar>
      </Link>
      <h1 className="text-2xl font-bold wrap-break-word sm:text-3xl">
        <Link
          href={`/persons/${person.wcaId}`}
          prefetch={false}
          className="text-link hover:text-link/80"
        >
          {displayName}
        </Link>
        {` — Resumen anual `}
        <Stat>{year}</Stat>
      </h1>
      <SummaryYearNav
        year={year}
        availableYears={availableYears}
        href={(availableYear) => `/summary/${availableYear}/${person.wcaId}`}
      />
      {shareData.highlights.length > 0 && (
        <div className="flex justify-center pt-1">
          <SummaryShareButton data={shareData} />
        </div>
      )}
      <p className="text-muted-foreground text-sm sm:text-base">
        En el año <Stat>{year}</Stat>, {displayName} compitió en{" "}
        <Stat>{competitionCount}</Stat>{" "}
        {competitionCount === 1 ? "competencia" : "competencias"} y{" "}
        <Stat>{roundCount}</Stat> {roundCount === 1 ? "ronda" : "rondas"} a
        través de <Stat>{eventCount}</Stat>{" "}
        {eventCount === 1 ? "evento" : "eventos"}, del{" "}
        <Stat>{formatSummaryDate(firstCompetitionDate)}</Stat> al{" "}
        <Stat>{formatSummaryDate(lastCompetitionDate)}</Stat>.
      </p>
    </div>
  );
}
