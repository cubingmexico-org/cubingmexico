import Link from "next/link";
import { ExternalLink, Radio } from "lucide-react";
import { buttonVariants } from "@workspace/ui/components/button";
import { cn } from "@workspace/ui/lib/utils";
import type { Competition } from "@/types/wca";
import { isCompetitionDateInProgress } from "@workspace/shared/competition-status";
import { cubingMexicoLiveUrl } from "@workspace/shared/live-urls";
import { RegistrationButton } from "./registration-button";
import { AddToCalendarButton } from "./add-to-calendar-button";

export function CompetitionActions({
  competition,
}: {
  competition: Competition;
}) {
  const liveNow =
    !competition.cancelled_at &&
    isCompetitionDateInProgress(competition.start_date, competition.end_date);

  return (
    <div className="flex flex-wrap gap-3">
      {liveNow ? (
        <Link
          className={cn(buttonVariants({ size: "lg" }))}
          href={cubingMexicoLiveUrl(competition.id)}
          prefetch={false}
        >
          <Radio />
          Resultados en vivo
        </Link>
      ) : null}
      {competition.cancelled_at ? (
        <span
          className={cn(
            buttonVariants({ variant: "outline", size: "lg" }),
            "opacity-60 pointer-events-none",
          )}
        >
          Cancelada
        </span>
      ) : (
        <>
          <RegistrationButton
            registrationOpen={competition.registration_open}
            registrationClose={competition.registration_close}
            registrationUrl={competition.url}
          />
          <AddToCalendarButton
            competition={{
              id: competition.id,
              name: competition.name,
              start_date: competition.start_date,
              end_date: competition.end_date,
              venue: competition.venue,
              venue_address: competition.venue_address,
              url: competition.url,
            }}
          />
        </>
      )}
      {!liveNow ? (
        <Link
          className={cn(buttonVariants({ variant: "outline", size: "lg" }))}
          href={cubingMexicoLiveUrl(competition.id)}
          prefetch={false}
        >
          <Radio />
          Resultados en vivo
        </Link>
      ) : null}
      <Link
        className={cn(buttonVariants({ variant: "outline", size: "lg" }))}
        href={competition.url}
        target="_blank"
        rel="noopener noreferrer"
      >
        <ExternalLink />
        Ver en WCA
      </Link>
    </div>
  );
}
