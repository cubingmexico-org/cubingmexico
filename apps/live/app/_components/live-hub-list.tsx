import Link from "next/link";
import { Radio } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@workspace/ui/components/card";
import { Badge } from "@workspace/ui/components/badge";
import { buttonVariants } from "@workspace/ui/components/button";
import { cn } from "@workspace/ui/lib/utils";
import { CompetitionLogo } from "@workspace/shared/components/competition-logo";
import { formatCityState } from "@workspace/shared/format";
import { formatDateRange } from "@workspace/shared/format";
import {
  getInProgressLiveCompetitions,
  getRecentPastLiveCompetitions,
  getUpcomingLiveCompetitions,
  type InProgressLiveCompetition,
} from "@workspace/shared/live-queries";

function CompetitionCard({
  comp,
  finished = false,
}: {
  comp: InProgressLiveCompetition;
  finished?: boolean;
}) {
  return (
    <li>
      <Link
        href={`/${comp.id}`}
        prefetch={false}
        className="block h-full rounded-xl border bg-card transition-colors hover:bg-accent/40"
      >
        <div className="flex gap-4 p-4">
          {comp.logo ? (
            <CompetitionLogo
              src={comp.logo}
              alt=""
              size={64}
              className="rounded-md bg-muted"
            />
          ) : (
            <div className="flex size-16 items-center justify-center rounded-md bg-muted">
              <Radio className="size-6 text-muted-foreground" />
            </div>
          )}
          <div className="min-w-0 space-y-1">
            <p className="line-clamp-2 font-semibold leading-snug">
              {comp.name}
            </p>
            <p className="text-sm text-muted-foreground">
              {formatCityState(comp.cityName, comp.stateName)}
            </p>
            <p className="text-sm text-muted-foreground">
              {formatDateRange(comp.startDate, comp.endDate)}
            </p>
            {finished ? (
              <Badge variant="secondary" className="text-muted-foreground">
                Finalizada
              </Badge>
            ) : null}
          </div>
        </div>
      </Link>
    </li>
  );
}

/** Fetches in-progress and recent comps; must sit under `<Suspense>` (cached hours). */
export async function LiveHubList() {
  const [inProgress, upcoming, recent] = await Promise.all([
    getInProgressLiveCompetitions(),
    getUpcomingLiveCompetitions(),
    getRecentPastLiveCompetitions(),
  ]);

  if (inProgress.length === 0 && upcoming.length === 0 && recent.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>
            No hay competencias en curso, próximas ni recientes
          </CardTitle>
          <CardDescription>
            Las competencias mexicanas aparecerán aquí los 15 días previos a su
            inicio, mientras estén en progreso y durante 30 días después.
            Mientras tanto puedes revisar el calendario de competencias.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Link
            href="/competitions"
            className={cn(buttonVariants({ variant: "outline" }))}
            prefetch={false}
          >
            Ver competencias
          </Link>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-10">
      <section className="space-y-4" aria-labelledby="live-in-progress">
        <h2 id="live-in-progress" className="text-lg font-semibold">
          En curso
        </h2>
        {inProgress.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            No hay competencias en curso.
          </p>
        ) : (
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {inProgress.map((comp) => (
              <CompetitionCard key={comp.id} comp={comp} />
            ))}
          </ul>
        )}
      </section>

      {upcoming.length > 0 ? (
        <section className="space-y-4" aria-labelledby="live-upcoming">
          <h2 id="live-upcoming" className="text-lg font-semibold">
            Próximas
          </h2>
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {upcoming.map((comp) => (
              <CompetitionCard key={comp.id} comp={comp} />
            ))}
          </ul>
        </section>
      ) : null}

      {recent.length > 0 ? (
        <section className="space-y-4" aria-labelledby="live-recent">
          <h2 id="live-recent" className="text-lg font-semibold">
            Recientes
          </h2>
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {recent.map((comp) => (
              <CompetitionCard key={comp.id} comp={comp} finished />
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
