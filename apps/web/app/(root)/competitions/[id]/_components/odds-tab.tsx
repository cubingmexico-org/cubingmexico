import { getCompetitorSolveBatches } from "@/lib/odds-queries";
import { OddsSimulatorPanel } from "@/components/odds/OddsSimulatorPanel";

interface OddsTabProps {
  eventId: string;
  competitorIds: ReadonlyArray<string>;
}

export async function OddsTab({ eventId, competitorIds }: OddsTabProps) {
  const topIds = competitorIds.slice(0, 16);
  const competitors = await getCompetitorSolveBatches(topIds, eventId, 24);

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">
        Simulación Monte Carlo (5,000 rondas) basada en el historial reciente de
        los competidores en el evento principal ({eventId}).
      </p>
      <OddsSimulatorPanel
        eventId={eventId}
        competitors={competitors}
        allowPartialSolves
        showHistoryTrend
      />
    </div>
  );
}
