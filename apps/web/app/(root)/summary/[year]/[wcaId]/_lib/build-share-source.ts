import type { CcYearSummary } from "@/lib/cubing-contests";
import type { AnnualSummary } from "./queries";
import {
  pickBestPrImprovement,
  type ShareHighlightSource,
} from "./share-highlights";

export function buildShareHighlightSource(
  summary: AnnualSummary,
  extras?: {
    unofficial?: CcYearSummary | null;
    goals?: { achieved: number; total: number } | null;
  },
): ShareHighlightSource {
  const top = summary.cubers.topShared[0] ?? null;

  return {
    competitionCount: summary.competitionCount,
    eventCount: summary.eventCount,
    podiums: summary.podiums,
    personalBests: summary.personalBests,
    solves: summary.solves,
    records: summary.records,
    championshipPodiums: summary.championshipPodiums,
    travelKm: summary.travelKm,
    prStreak: summary.prStreak,
    states: summary.states,
    staff: summary.staff,
    kinchSor: summary.kinchSor,
    mollerz: summary.mollerz,
    cubers: {
      total: summary.cubers.total,
      topName: top?.name ?? top?.wcaId ?? null,
      topShared: top?.sharedCompetitions ?? 0,
    },
    goals: extras?.goals ?? null,
    unofficial: extras?.unofficial
      ? {
          competitionCount: extras.unofficial.competitionCount,
          resultCount: extras.unofficial.resultCount,
        }
      : null,
    bestPrImprovement: pickBestPrImprovement({
      singleImprovements: summary.personalBests.singleImprovements,
      averageImprovements: summary.personalBests.averageImprovements,
    }),
    achievementsCount: summary.achievements.length,
  };
}
