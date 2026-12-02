import { formatInt } from "../../../_lib/share-types";
import { shortPersonName, type SharePrImprovement } from "./share-highlights";
import type { Tier } from "@/types";

export type SectionSharePerson = {
  name: string;
  wcaId: string;
  year: number;
  avatarUrl?: string | null;
};

export type SectionShareKind =
  | "podiums"
  | "championship"
  | "prs"
  | "records"
  | "solves"
  | "streak"
  | "travel"
  | "cubers"
  | "kinch"
  | "mollerz"
  | "nemesis"
  | "firsts"
  | "staff"
  | "goals";

export type SectionEventMedals = {
  eventId: string;
  eventName: string;
  gold: number;
  silver: number;
  bronze: number;
};

export type SectionNamedCount = {
  name: string;
  count: number;
  eventId?: string;
  stateId?: string | null;
};

export type SectionSharePayload =
  | {
      kind: "podiums";
      total: number;
      events: number;
      gold: number;
      silver: number;
      bronze: number;
      championshipTotal?: number;
      championshipMx?: number;
      championshipNac?: number;
      championshipWorld?: number;
      topEvents: SectionEventMedals[];
    }
  | {
      kind: "championship";
      total: number;
      mx: number;
      nac: number;
      world: number;
      rows: Array<{
        eventId: string;
        eventName: string;
        championshipType: string;
        competitionName: string;
        position: number;
      }>;
    }
  | {
      kind: "prs";
      totalBreaks: number;
      events: number;
      singleBreaks: number;
      averageBreaks: number;
      bestImprovement?: SharePrImprovement | null;
      topEvents: SectionNamedCount[];
      topImprovements: SharePrImprovement[];
    }
  | {
      kind: "records";
      wr: number;
      nar: number;
      nr: number;
      sr: number;
      topSrEvents: SectionNamedCount[];
    }
  | {
      kind: "solves";
      totalSolves: number;
      totalAttempts: number;
      topEvents: SectionNamedCount[];
    }
  | {
      kind: "streak";
      length: number;
      competitions: Array<{ name: string; date: string }>;
    }
  | {
      kind: "travel";
      stateCount: number;
      firstTimeStates: number;
      travelKm: number | null;
      topStates: SectionNamedCount[];
      firstTime: Array<{ stateId: string; stateName: string }>;
    }
  | {
      kind: "cubers";
      total: number;
      repeated: number;
      companions: SectionNamedCount[];
    }
  | {
      kind: "kinch";
      kinchBefore: number;
      kinchAfter: number;
      sorSingleBefore: number;
      sorSingleAfter: number;
      sorAverageBefore: number;
      sorAverageAfter: number;
    }
  | {
      kind: "mollerz";
      tierBefore: Tier | null;
      tierAfter: Tier | null;
      speedAveragesAfter: number;
      bldFmcMeansAfter: number;
      eventsWonAfter: number;
      hasWorldRecord: boolean;
      hasWorldChampionshipPodium: boolean;
    }
  | {
      kind: "nemesis";
      before: number | null;
      after: number | null;
      slotCountAfter: number;
    }
  | {
      kind: "firsts";
      isDebutYear: boolean;
      isFirstPodiumYear: boolean;
      year: number;
    }
  | {
      kind: "staff";
      organized: number;
      delegated: number;
      competitions: Array<{
        name: string;
        role: "organizador" | "delegado";
        stateId?: string | null;
        stateName?: string | null;
      }>;
    }
  | {
      kind: "goals";
      achieved: number;
      total: number;
      items: Array<{ label: string; achieved: boolean }>;
    };

export function sectionShareSubtitle(kind: SectionShareKind): string {
  switch (kind) {
    case "podiums":
      return "Podios";
    case "championship":
      return "Podios en campeonatos";
    case "prs":
      return "Récords personales";
    case "records":
      return "Récords";
    case "solves":
      return "Resoluciones";
    case "streak":
      return "Racha de PRs";
    case "travel":
      return "Estados y kilómetros";
    case "cubers":
      return "Cuberos";
    case "kinch":
      return "Kinch y SoR";
    case "mollerz":
      return "Sistema Mollerz";
    case "nemesis":
      return "Némesis";
    case "firsts":
      return "Primeras veces";
    case "staff":
      return "Staff";
    case "goals":
      return "Metas";
  }
}

export function sectionShareFilename(
  person: SectionSharePerson,
  kind: SectionShareKind,
): string {
  return `resumen-${person.year}-${person.wcaId}-${kind}.png`;
}

export function formatMedalLine(args: {
  gold: number;
  silver: number;
  bronze: number;
}): string {
  return [
    args.gold > 0 ? `${formatInt(args.gold)} oro` : null,
    args.silver > 0 ? `${formatInt(args.silver)} plata` : null,
    args.bronze > 0 ? `${formatInt(args.bronze)} bronce` : null,
  ]
    .filter(Boolean)
    .join(" · ");
}

export function formatCuberDetail(
  topName: string | null,
  topShared: number,
): string | null {
  if (!topName || topShared <= 0) return null;
  return `más con ${shortPersonName(topName)} (${formatInt(topShared)})`;
}

export function podiumWeight(row: {
  gold: number;
  silver: number;
  bronze: number;
}): number {
  return row.gold * 3 + row.silver * 2 + row.bronze;
}

export function takeTopPodiumEvents(
  rows: Array<{
    eventId: string;
    eventName: string;
    gold: number;
    silver: number;
    bronze: number;
  }>,
  limit = 6,
): SectionEventMedals[] {
  return [...rows]
    .sort(
      (a, b) =>
        podiumWeight(b) - podiumWeight(a) ||
        b.gold - a.gold ||
        b.silver - a.silver,
    )
    .slice(0, limit)
    .map((row) => ({
      eventId: row.eventId,
      eventName: row.eventName,
      gold: row.gold,
      silver: row.silver,
      bronze: row.bronze,
    }));
}

export function takeTopNamedCounts(
  rows: Array<{
    name: string;
    count: number;
    eventId?: string;
    stateId?: string | null;
  }>,
  limit = 5,
): SectionNamedCount[] {
  return [...rows]
    .filter((row) => row.count > 0 && row.name)
    .sort((a, b) => b.count - a.count)
    .slice(0, limit);
}
