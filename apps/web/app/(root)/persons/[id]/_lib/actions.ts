"use server";

import { getPublicGoalYears } from "./public-goals";
import { getGoalViews, goalAsOfDay } from "@/lib/goals/evaluate";
import { isGoalYearClosed } from "@/app/(root)/summary/_lib/summary-year";
import {
  getPersonChampionshipPodiums,
  getPersonCompetitionLocations,
  getPersonCompetitionResults,
  getPersonPodiumsByEvent,
  getPersonPrStreaks,
  getPersonRecordHistory,
  getPersonStaffCompetitions,
  getPersonUnofficialPodiumsByEvent,
  getPersonUnofficialResults,
  getPersonUpcomingCompetitions,
} from "./queries";
import { getStatesGeoJSON } from "@/db/queries";
import {
  getNemesisReport,
  getNemesizedReport,
} from "../../_lib/nemesis-queries";
import { requireEventId, requireWcaId } from "@/lib/action-input";
import { eventScopeFromDeprecated } from "@/lib/official-events";

export async function loadPersonCompetitionResults(
  wcaId: string,
  eventId: string,
) {
  return getPersonCompetitionResults(
    requireWcaId(wcaId),
    requireEventId(eventId),
  );
}

export async function loadPersonRecordHistory(wcaId: string) {
  return getPersonRecordHistory(requireWcaId(wcaId));
}

export async function loadPersonChampionshipPodiums(wcaId: string) {
  return getPersonChampionshipPodiums(requireWcaId(wcaId));
}

export async function loadPersonPrStreaks(
  wcaId: string,
  includeDeprecated: boolean,
) {
  return getPersonPrStreaks(
    requireWcaId(wcaId),
    eventScopeFromDeprecated(includeDeprecated === true),
  );
}

export async function loadPersonPodiumsByEvent(
  wcaId: string,
  includeDeprecated: boolean,
) {
  return getPersonPodiumsByEvent(
    requireWcaId(wcaId),
    eventScopeFromDeprecated(includeDeprecated === true),
  );
}

export async function loadPersonStaffCompetitions(wcaId: string) {
  return getPersonStaffCompetitions(requireWcaId(wcaId));
}

export async function loadPersonUpcomingCompetitions(wcaId: string) {
  return getPersonUpcomingCompetitions(requireWcaId(wcaId));
}

export async function loadPersonUnofficialResults(wcaId: string) {
  return getPersonUnofficialResults(requireWcaId(wcaId));
}

export type PublicGoalYear = {
  year: number;
  /** The year is over, so unmet goals count as missed. */
  closed: boolean;
  goals: {
    id: string;
    label: string;
    progress: string | null;
    achieved: boolean;
  }[];
};

/** Only public goals leave the server; private goals are filtered out here. */
export async function loadPersonPublicGoals(
  wcaId: string,
): Promise<PublicGoalYear[]> {
  const id = requireWcaId(wcaId);
  const now = new Date();
  const years = await getPublicGoalYears(id);

  const byYear = await Promise.all(
    years.map(async (year) => {
      const views = await getGoalViews(id, year, goalAsOfDay(year, now));
      const goals = views
        .filter((goal) => goal.isPublic)
        .map(({ id: goalId, label, progress, achieved }) => ({
          id: goalId,
          label,
          progress,
          achieved,
        }));
      return { year, closed: isGoalYearClosed(year, now), goals };
    }),
  );

  return byYear.filter((entry) => entry.goals.length > 0);
}

export async function loadPersonUnofficialPodiums(wcaId: string) {
  return getPersonUnofficialPodiumsByEvent(requireWcaId(wcaId));
}

export async function loadPersonNemeses(
  wcaId: string,
  includeDeprecated: boolean,
) {
  const id = requireWcaId(wcaId);
  const scope = eventScopeFromDeprecated(includeDeprecated === true);
  const [report, nemesized] = await Promise.all([
    getNemesisReport(id, scope),
    getNemesizedReport(id, scope),
  ]);
  return { report, nemesized, includeDeprecated: scope === "all" };
}

export async function loadPersonMapData(wcaId: string) {
  const [locations, statesData] = await Promise.all([
    getPersonCompetitionLocations(requireWcaId(wcaId)),
    getStatesGeoJSON(),
  ]);

  const stateIds = locations
    .map((location) => location.stateId)
    .filter((stateId): stateId is string => stateId !== null);

  return {
    locations,
    statesData,
    visitedStateCount: new Set(stateIds).size,
  };
}
