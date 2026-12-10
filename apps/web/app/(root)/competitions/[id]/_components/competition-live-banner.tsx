import Link from "next/link";
import { ArrowRight, Radio } from "lucide-react";
import type { Competition } from "@/types/wca";
import { isCompetitionDateInProgress } from "@workspace/shared/competition-status";
import { cubingMexicoLiveUrl } from "@workspace/shared/live-urls";
import { cn } from "@workspace/ui/lib/utils";

export function CompetitionLiveBanner({
  competition,
}: {
  competition: Competition;
}) {
  if (competition.cancelled_at) return null;
  if (
    !isCompetitionDateInProgress(competition.start_date, competition.end_date)
  ) {
    return null;
  }

  return (
    <aside
      aria-label="Resultados en vivo"
      className="mb-6 overflow-hidden rounded-xl border border-brand/30 bg-brand/10"
    >
      <Link
        href={cubingMexicoLiveUrl(competition.id)}
        prefetch={false}
        className={cn(
          "flex items-center gap-3 px-4 py-3 sm:gap-4 sm:px-5",
          "transition-colors hover:bg-brand/15",
        )}
      >
        <span className="flex size-9 shrink-0 items-center justify-center rounded-md bg-brand text-white">
          <Radio className="size-4 animate-pulse" aria-hidden />
        </span>
        <div className="min-w-0 grow">
          <p className="font-display text-xs font-semibold uppercase tracking-wide text-brand">
            En vivo
          </p>
          <p className="font-medium text-foreground">
            Esta competencia está en curso — mira los resultados en vivo
          </p>
        </div>
        <span className="hidden shrink-0 items-center gap-1 text-sm font-medium text-brand sm:inline-flex">
          Ver resultados
          <ArrowRight className="size-4" aria-hidden />
        </span>
      </Link>
    </aside>
  );
}
