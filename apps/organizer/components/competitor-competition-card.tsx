"use client";

import { format } from "date-fns";
import { es } from "date-fns/locale";
import { MapPin, Calendar, Award } from "lucide-react";
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@workspace/ui/components/card";
import { Button } from "@workspace/ui/components/button";
import { Badge } from "@workspace/ui/components/badge";
import { cn } from "@workspace/ui/lib/utils";
import { useRouter } from "next/navigation";
import type { CompetedCompetition } from "@/db/queries";

const statusConfig = {
  upcoming: {
    label: "Próxima",
    className:
      "bg-green-500/10 text-green-600 hover:bg-green-500/20 dark:text-green-400",
  },
  ongoing: {
    label: "En Curso",
    className:
      "bg-blue-500/10 text-blue-600 hover:bg-blue-500/20 dark:text-blue-400",
  },
  past: {
    label: "Finalizada",
    className:
      "bg-slate-500/10 text-slate-600 hover:bg-slate-500/20 dark:text-slate-400",
  },
};

export function CompetitorCompetitionCard({
  competition,
  status,
  claimToken,
}: {
  competition: CompetedCompetition;
  status: "upcoming" | "ongoing" | "past";
  claimToken: string | null;
}) {
  const router = useRouter();
  const isSameDay =
    competition.startDate.toDateString() === competition.endDate.toDateString();
  const certificateAvailable = Boolean(claimToken);

  return (
    <Card className="group overflow-hidden transition-all duration-300 hover:shadow-lg hover:scale-[1.02] hover:border-primary/50">
      <CardHeader className="space-y-3">
        <div className="flex items-start justify-between gap-2">
          <div className="flex min-w-0 items-start gap-3">
            {competition.logo ? (
              // eslint-disable-next-line @next/next/no-img-element -- external WCA / UploadThing URL
              <img
                src={competition.logo}
                alt=""
                className="mt-0.5 size-10 shrink-0 rounded-md object-contain"
              />
            ) : null}
            <CardTitle className="line-clamp-2 text-xl leading-tight">
              {competition.name}
            </CardTitle>
          </div>
          {competition.cancelled ? (
            <Badge variant="destructive" className="shrink-0 font-medium">
              Cancelada
            </Badge>
          ) : (
            <Badge
              variant="secondary"
              className={cn(
                "shrink-0 font-medium",
                statusConfig[status].className,
              )}
            >
              {statusConfig[status].label}
            </Badge>
          )}
        </div>
      </CardHeader>
      <CardContent>
        <div className="space-y-3">
          <div className="flex items-start gap-2">
            <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
            <span className="text-sm text-muted-foreground">
              {competition.cityName}
            </span>
          </div>
          <div className="flex items-start gap-2">
            <Calendar className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
            <span className="text-sm text-muted-foreground">
              {isSameDay
                ? format(competition.startDate, "d 'de' MMMM 'de' yyyy", {
                    locale: es,
                  })
                : `${format(competition.startDate, "d 'de' MMM", { locale: es })} - ${format(competition.endDate, "d 'de' MMM 'de' yyyy", { locale: es })}`}
            </span>
          </div>
        </div>
      </CardContent>
      <CardFooter className="pt-6">
        <Button
          className="w-full shadow-sm"
          size="sm"
          disabled={!certificateAvailable}
          onClick={() => {
            if (!claimToken) return;
            router.push(`/claim/${claimToken}`);
          }}
        >
          <Award />
          {certificateAvailable
            ? "Ver certificado"
            : "Certificado no disponible"}
        </Button>
      </CardFooter>
    </Card>
  );
}
