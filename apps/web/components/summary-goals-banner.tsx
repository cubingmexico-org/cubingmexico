import Link from "next/link";
import { ArrowRight, CalendarDays, Target } from "lucide-react";
import { cn } from "@workspace/ui/lib/utils";

type SummaryGoalsBannerProps = {
  summaryYear: number;
  goalYear: number;
  summaryHref: string | null;
};

export function SummaryGoalsBanner({
  summaryYear,
  goalYear,
  summaryHref,
}: SummaryGoalsBannerProps) {
  return (
    <aside
      aria-label="Resúmenes anuales y metas"
      className="border-b border-brand/25 bg-brand/10"
    >
      <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:gap-4 sm:px-6">
        <div className="flex min-w-0 grow items-start gap-3 sm:items-center">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-md bg-brand text-white">
            <CalendarDays className="size-4" aria-hidden />
          </span>
          <div className="min-w-0 grow">
            <p className="font-display text-xs font-semibold uppercase tracking-wide text-brand">
              Ya disponibles
            </p>
            <p className="font-medium text-foreground">
              Resúmenes anuales {summaryYear}
            </p>
            <p className="text-sm text-muted-foreground">
              Define tus metas {goalYear} antes del 10 de enero
            </p>
          </div>
        </div>
        <div className="flex shrink-0 flex-wrap gap-2 sm:justify-end">
          {summaryHref ? (
            <Link
              href={summaryHref}
              prefetch={false}
              className={cn(
                "inline-flex items-center gap-1 rounded-md px-3 py-2 text-sm font-medium",
                "text-brand transition-colors hover:bg-brand/15",
              )}
            >
              Ver mi resumen
              <ArrowRight className="size-4" aria-hidden />
            </Link>
          ) : null}
          <Link
            href="/goals"
            prefetch={false}
            className={cn(
              "inline-flex items-center gap-1 rounded-md bg-brand px-3 py-2 text-sm font-medium text-white",
              "transition-colors hover:bg-brand/90",
            )}
          >
            <Target className="size-4" aria-hidden />
            Mis metas
          </Link>
        </div>
      </div>
    </aside>
  );
}
