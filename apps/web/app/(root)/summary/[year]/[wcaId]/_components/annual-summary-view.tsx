import type { GeoJSONProps } from "react-leaflet";
import type { CcYearSummary } from "@/lib/cubing-contests";
import { KinchSorSection } from "../../../_components/kinch-sor-section";
import { UnofficialSummarySection } from "../../../_components/unofficial-summary-section";
import { prevYearLabel, subjectPronoun } from "../_lib/format";
import type { AnnualSummary } from "../_lib/queries";
import { PrStreakSection, SolvesSection } from "./competition-sections";
import { CubersSection } from "./cubers-section";
import { MollerzSection } from "./mollerz-section";
import { PersonalBestsSection } from "./personal-bests-section";
import { ChampionshipPodiumsSection, PodiumsSection } from "./podiums-section";
import { RankProgressSection } from "./rank-progress-section";
import { RecordsSection } from "./records-section";
import { StaffSection } from "./staff-section";
import { StatesSection, TravelKmSection } from "./states-section";
import { SummaryHeader } from "./summary-header";
import {
  AchievementsSection,
  FirstsSection,
  NemesisSection,
} from "./year-extras-sections";
import { YearMapSection } from "./year-map-section";

type Props = {
  summary: AnnualSummary;
  unofficial?: CcYearSummary | null;
  avatarUrl?: string | null;
  statesData?: GeoJSONProps["data"] | null;
  goals?: { achieved: number; total: number } | null;
};

export function AnnualSummaryView({
  summary,
  unofficial,
  avatarUrl,
  statesData = null,
  goals = null,
}: Props) {
  const {
    person,
    year,
    podiums,
    records,
    championshipPodiums,
    prStreak,
    solves,
    personalBests,
    cubers,
    states,
    travelKm,
    mapLocations,
    firsts,
    achievements,
    nemesis,
    rankProgress,
    kinchSor,
    mollerz,
    staff,
  } = summary;

  const pronoun = subjectPronoun(person.gender);
  const hasStates = states.visits.length > 0;

  return (
    <div className="mx-auto flex w-full min-w-0 max-w-4xl flex-col gap-8">
      <SummaryHeader
        summary={summary}
        avatarUrl={avatarUrl}
        unofficial={unofficial}
        goals={goals}
      />

      <FirstsSection
        year={year}
        pronoun={pronoun}
        firsts={firsts}
        achievements={achievements}
      />
      <AchievementsSection year={year} achievements={achievements} />

      <PodiumsSection
        pronoun={pronoun}
        podiums={podiums}
        championship={championshipPodiums}
      />

      <RecordsSection pronoun={pronoun} records={records} />

      {unofficial && unofficial.resultCount > 0 && (
        <UnofficialSummarySection
          lead={`${pronoun} registró`}
          summary={unofficial}
        />
      )}

      <ChampionshipPodiumsSection
        pronoun={pronoun}
        championshipPodiums={championshipPodiums}
      />

      <PrStreakSection year={year} prStreak={prStreak} />

      <SolvesSection pronoun={pronoun} solves={solves} />

      <PersonalBestsSection
        pronoun={pronoun}
        year={year}
        personalBests={personalBests}
      />

      <CubersSection pronoun={pronoun} gender={person.gender} cubers={cubers} />

      <StatesSection pronoun={pronoun} states={states} travelKm={travelKm} />

      <YearMapSection locations={mapLocations} statesData={statesData} />

      <TravelKmSection
        pronoun={pronoun}
        year={year}
        travelKm={travelKm}
        stateCount={states.visits.length}
        firstTimeStates={states.firstTime.length}
        shareWhenNoStates={!hasStates}
      />

      <NemesisSection year={year} pronoun={pronoun} nemesis={nemesis} />

      <RankProgressSection year={year} rankProgress={rankProgress} />

      <KinchSorSection
        description={
          <>
            Comparación de puntajes al inicio y al final de {year} (no es el
            lugar nacional).
          </>
        }
        beforeLabel={prevYearLabel(year)}
        year={year}
        kinchSor={kinchSor}
        sharePayload={{
          kind: "kinch",
          kinchBefore: kinchSor.kinchBefore,
          kinchAfter: kinchSor.kinchAfter,
          sorSingleBefore: kinchSor.sorSingleBefore,
          sorSingleAfter: kinchSor.sorSingleAfter,
          sorAverageBefore: kinchSor.sorAverageBefore,
          sorAverageAfter: kinchSor.sorAverageAfter,
        }}
      />

      <MollerzSection year={year} mollerz={mollerz} />

      <StaffSection pronoun={pronoun} staff={staff} />
    </div>
  );
}
