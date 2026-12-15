import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@workspace/ui/components/table";
import { cn } from "@workspace/ui/lib/utils";
import { MedalBreakdown } from "../../../_components/medal-breakdown";
import { SummaryPodiumsByEventChart } from "../../../_components/summary-podiums-by-event-chart";
import { Stat } from "../../../_components/summary-stat";
import {
  EventNameCell,
  MedalCells,
} from "../../../_components/summary-table-cells";
import { championshipLabel } from "../../../_lib/format";
import type { AnnualSummary } from "../_lib/queries";
import { takeTopPodiumEvents } from "../_lib/section-share";
import { SectionHeading } from "./section-heading";

export function PodiumsSection({
  pronoun,
  podiums,
  championship,
}: {
  pronoun: string;
  podiums: AnnualSummary["podiums"];
  championship?: AnnualSummary["championshipPodiums"] | null;
}) {
  if (podiums.total <= 0) return null;

  return (
    <section className="space-y-3">
      <SectionHeading
        title="Podios"
        payload={{
          kind: "podiums",
          total: podiums.total,
          events: podiums.events,
          gold: podiums.gold,
          silver: podiums.silver,
          bronze: podiums.bronze,
          championshipTotal:
            championship && championship.total > 0
              ? championship.total
              : undefined,
          championshipMx: championship?.mx,
          championshipNac: championship?.nac,
          championshipWorld: championship?.world,
          topEvents: takeTopPodiumEvents(podiums.byEvent),
        }}
      />
      <p className="text-muted-foreground text-sm sm:text-base">
        {pronoun} estuvo en el podio <Stat>{podiums.total}</Stat>{" "}
        {podiums.total === 1 ? "vez" : "veces"} en <Stat>{podiums.events}</Stat>{" "}
        {podiums.events === 1 ? "evento" : "eventos"}, con{" "}
        <MedalBreakdown
          gold={podiums.gold}
          silver={podiums.silver}
          bronze={podiums.bronze}
        />
        {podiums.gold > 0 && (
          <>
            {" "}
            (<Stat>{podiums.gold}</Stat>{" "}
            {podiums.gold === 1 ? "primer lugar" : "primeros lugares"})
          </>
        )}
        .
      </p>
      <SummaryPodiumsByEventChart events={podiums.byEvent} />
      <div className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Evento</TableHead>
              <TableHead className="text-center">Oro</TableHead>
              <TableHead className="text-center">Plata</TableHead>
              <TableHead className="text-center">Bronce</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {podiums.byEvent.map((row) => (
              <TableRow key={row.eventId}>
                <EventNameCell
                  eventId={row.eventId}
                  eventName={row.eventName}
                />
                <MedalCells
                  gold={row.gold}
                  silver={row.silver}
                  bronze={row.bronze}
                />
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </section>
  );
}

export function ChampionshipPodiumsSection({
  pronoun,
  championshipPodiums,
}: {
  pronoun: string;
  championshipPodiums: AnnualSummary["championshipPodiums"];
}) {
  if (championshipPodiums.total <= 0) return null;

  return (
    <section className="space-y-3">
      <SectionHeading
        title="Podios en campeonatos"
        payload={{
          kind: "championship",
          total: championshipPodiums.total,
          mx: championshipPodiums.mx,
          nac: championshipPodiums.nac,
          world: championshipPodiums.world,
          rows: championshipPodiums.rows.map((row) => ({
            eventId: row.eventId,
            eventName: row.eventName,
            championshipType: row.championshipType,
            competitionName: row.competitionName,
            position: row.position,
          })),
        }}
      />
      <p className="text-muted-foreground text-sm sm:text-base">
        {pronoun} subió al podio <Stat>{championshipPodiums.total}</Stat>{" "}
        {championshipPodiums.total === 1 ? "vez" : "veces"} en campeonatos:
        <Stat>{championshipPodiums.mx}</Stat> nacional
        {championshipPodiums.mx === 1 ? "" : "es"},{" "}
        <Stat>{championshipPodiums.nac}</Stat> NAC y{" "}
        <Stat>{championshipPodiums.world}</Stat> mundial
        {championshipPodiums.world === 1 ? "" : "es"}.
      </p>
      <div className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Campeonato</TableHead>
              <TableHead>Competencia</TableHead>
              <TableHead>Evento</TableHead>
              <TableHead className="text-center">Posición</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {championshipPodiums.rows.map((row, index) => (
              <TableRow key={`${row.competitionName}-${row.eventId}-${index}`}>
                <TableCell>{championshipLabel(row.championshipType)}</TableCell>
                <TableCell>{row.competitionName}</TableCell>
                <EventNameCell
                  eventId={row.eventId}
                  eventName={row.eventName}
                />
                <TableCell
                  className={cn(
                    "text-center font-semibold",
                    row.position === 1 && "text-amber-500 dark:text-amber-400",
                    row.position === 2 && "text-slate-500 dark:text-slate-300",
                    row.position === 3 &&
                      "text-yellow-700 dark:text-yellow-600",
                  )}
                >
                  {row.position}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </section>
  );
}
