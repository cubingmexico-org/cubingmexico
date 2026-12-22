import { CompetitionOddsPanel } from "./competition-odds-panel";
import type { OddsEventCompetitors } from "../_lib/queries";

interface OddsTabProps {
  mainEventId: string;
  events: OddsEventCompetitors[];
}

export function OddsTab({ mainEventId, events }: OddsTabProps) {
  return <CompetitionOddsPanel mainEventId={mainEventId} events={events} />;
}
