import { formatAttemptValue } from "@/lib/utils";
import type { Tier } from "@/types";
import {
  formatInt,
  MAX_OVERVIEW_HIGHLIGHTS,
  type ShareHighlight,
} from "../../../_lib/share-types";

export type {
  ShareHighlight,
  ShareHighlightTone,
} from "../../../_lib/share-types";

export type SharePrImprovement = {
  eventId: string;
  eventName: string;
  type: "single" | "average";
  improvement: number;
  improvementPercent: number;
};

/** Minimal summary fields needed to build share-card highlights. */
export type ShareHighlightSource = {
  competitionCount: number;
  eventCount: number;
  podiums: {
    total: number;
    gold: number;
    silver: number;
    bronze: number;
  };
  personalBests: {
    totalBreaks: number;
    singleBreaks: number;
    averageBreaks: number;
  };
  solves: {
    totalSolves: number;
    totalAttempts: number;
  };
  records: {
    wr: number;
    nar: number;
    nr: number;
    sr: number;
  };
  championshipPodiums: {
    total: number;
  };
  travelKm: number | null;
  prStreak: {
    length: number;
  } | null;
  states: {
    visits: { stateId: string }[];
    firstTime: { stateId: string }[];
  };
  staff: {
    organized: unknown[];
    delegated: unknown[];
  };
  kinchSor?: {
    kinchBefore: number;
    kinchAfter: number;
  } | null;
  mollerz?: {
    tierBefore: Tier | null;
    tierAfter: Tier | null;
  } | null;
  cubers?: {
    total: number;
    topName: string | null;
    topShared: number;
  } | null;
  goals?: {
    achieved: number;
    total: number;
  } | null;
  unofficial?: {
    competitionCount: number;
    resultCount: number;
  } | null;
  bestPrImprovement?: SharePrImprovement | null;
  achievementsCount?: number;
};

export type ShareCardData = {
  name: string;
  wcaId: string;
  year: number;
  avatarUrl?: string | null;
  highlights: ShareHighlight[];
};

function take(highlights: ShareHighlight[], max: number): ShareHighlight[] {
  return highlights.slice(0, max);
}

function competitionsHighlight(
  source: ShareHighlightSource,
): ShareHighlight | null {
  if (source.competitionCount <= 0) return null;
  return {
    id: "competitions",
    label: source.competitionCount === 1 ? "Competencia" : "Competencias",
    value: formatInt(source.competitionCount),
  };
}

function podiumsHighlight(source: ShareHighlightSource): ShareHighlight | null {
  if (source.podiums.total <= 0) return null;
  const { gold, silver, bronze } = source.podiums;
  const medals = [
    gold > 0 ? `${formatInt(gold)} oro` : null,
    silver > 0 ? `${formatInt(silver)} plata` : null,
    bronze > 0 ? `${formatInt(bronze)} bronce` : null,
  ].filter(Boolean);
  return {
    id: "podiums",
    label: source.podiums.total === 1 ? "Podio" : "Podios",
    value: formatInt(source.podiums.total),
    detail: medals.length > 0 ? medals.join(" · ") : undefined,
    tone: "gold",
  };
}

function prsHighlight(source: ShareHighlightSource): ShareHighlight | null {
  if (source.personalBests.totalBreaks <= 0) return null;
  const { singleBreaks, averageBreaks } = source.personalBests;
  const prParts = [
    singleBreaks > 0
      ? `${formatInt(singleBreaks)} ${singleBreaks === 1 ? "single" : "singles"}`
      : null,
    averageBreaks > 0
      ? `${formatInt(averageBreaks)} ${averageBreaks === 1 ? "average" : "averages"}`
      : null,
  ].filter(Boolean);
  return {
    id: "prs",
    label:
      source.personalBests.totalBreaks === 1
        ? "Récord personal"
        : "Récords personales",
    value: formatInt(source.personalBests.totalBreaks),
    detail: prParts.length > 0 ? prParts.join(" · ") : undefined,
  };
}

function solvesHighlight(source: ShareHighlightSource): ShareHighlight | null {
  if (source.solves.totalSolves <= 0) return null;
  return {
    id: "solves",
    label: source.solves.totalSolves === 1 ? "Resolución" : "Resoluciones",
    value: formatInt(source.solves.totalSolves),
    detail:
      source.solves.totalAttempts > 0
        ? `${formatInt(source.solves.totalAttempts)} ${
            source.solves.totalAttempts === 1 ? "intento" : "intentos"
          }`
        : undefined,
  };
}

function recordsHighlight(source: ShareHighlightSource): ShareHighlight | null {
  const recordsTotal =
    source.records.wr +
    source.records.nar +
    source.records.nr +
    source.records.sr;
  if (recordsTotal <= 0) return null;
  const parts: string[] = [];
  if (source.records.wr > 0) parts.push(`${formatInt(source.records.wr)} WR`);
  if (source.records.nar > 0)
    parts.push(`${formatInt(source.records.nar)} NAR`);
  if (source.records.nr > 0) parts.push(`${formatInt(source.records.nr)} NR`);
  if (source.records.sr > 0) parts.push(`${formatInt(source.records.sr)} SR`);
  return {
    id: "records",
    label: recordsTotal === 1 ? "Récord" : "Récords",
    value: formatInt(recordsTotal),
    detail: parts.join(" · "),
  };
}

function championshipHighlight(
  source: ShareHighlightSource,
): ShareHighlight | null {
  if (source.championshipPodiums.total <= 0) return null;
  return {
    id: "championship",
    label:
      source.championshipPodiums.total === 1
        ? "Podio de campeonato"
        : "Podios de campeonato",
    value: formatInt(source.championshipPodiums.total),
    tone: "gold",
  };
}

function travelHighlight(source: ShareHighlightSource): ShareHighlight | null {
  if (source.travelKm == null || source.travelKm <= 0) return null;
  return {
    id: "travel",
    label: "Kilómetros",
    value: formatInt(Math.round(source.travelKm)),
    detail: "recorridos en línea recta",
  };
}

function prStreakHighlight(
  source: ShareHighlightSource,
): ShareHighlight | null {
  if (source.prStreak == null || source.prStreak.length < 2) return null;
  return {
    id: "pr-streak",
    label: "Mejor racha",
    value: formatInt(source.prStreak.length),
    detail:
      source.prStreak.length === 1
        ? "competencia con PR"
        : "competencias con PR",
  };
}

function statesHighlight(source: ShareHighlightSource): ShareHighlight | null {
  if (source.states.visits.length <= 0) return null;
  const firstTime = source.states.firstTime.length;
  return {
    id: "states",
    label: source.states.visits.length === 1 ? "Estado" : "Estados",
    value: formatInt(source.states.visits.length),
    detail:
      firstTime > 0 ? `${formatInt(firstTime)} por primera vez` : undefined,
  };
}

function eventsHighlight(source: ShareHighlightSource): ShareHighlight | null {
  if (source.eventCount <= 0) return null;
  return {
    id: "events",
    label: source.eventCount === 1 ? "Evento" : "Eventos",
    value: formatInt(source.eventCount),
  };
}

function staffHighlight(source: ShareHighlightSource): ShareHighlight | null {
  const staffTotal =
    source.staff.organized.length + source.staff.delegated.length;
  if (staffTotal <= 0) return null;
  const parts = [
    source.staff.organized.length > 0
      ? `${formatInt(source.staff.organized.length)} org.`
      : null,
    source.staff.delegated.length > 0
      ? `${formatInt(source.staff.delegated.length)} del.`
      : null,
  ].filter(Boolean);
  return {
    id: "staff",
    label: "Organización",
    value: formatInt(staffTotal),
    detail: parts.join(" · "),
  };
}

function kinchHighlight(source: ShareHighlightSource): ShareHighlight | null {
  const kinch = source.kinchSor;
  if (!kinch || kinch.kinchAfter <= 0) return null;
  const delta = kinch.kinchAfter - kinch.kinchBefore;
  return {
    id: "kinch",
    label: "Kinch",
    value: kinch.kinchAfter.toFixed(1),
    detail:
      delta !== 0
        ? `${delta > 0 ? "+" : ""}${delta.toFixed(1)} en el año`
        : undefined,
  };
}

function mollerzHighlight(source: ShareHighlightSource): ShareHighlight | null {
  const mollerz = source.mollerz;
  if (!mollerz?.tierAfter) return null;
  const upgraded =
    mollerz.tierBefore != null && mollerz.tierBefore !== mollerz.tierAfter;
  return {
    id: "mollerz",
    label: "Mollerz",
    value: mollerz.tierAfter,
    detail: upgraded
      ? `desde ${mollerz.tierBefore}`
      : mollerz.tierBefore
        ? "sin cambio de nivel"
        : "nivel del año",
    tone: "gold",
  };
}

export function shortPersonName(name: string): string {
  const cleaned = name.replace(/\s*\(.*\)\s*$/, "").trim();
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length <= 2) return cleaned;
  return `${parts[0]} ${parts[2] ?? parts[1]}`;
}

function cubersHighlight(source: ShareHighlightSource): ShareHighlight | null {
  const cubers = source.cubers;
  if (!cubers || cubers.total <= 0) return null;
  return {
    id: "cubers",
    label: cubers.total === 1 ? "Cubero" : "Cuberos",
    value: formatInt(cubers.total),
    detail:
      cubers.topName && cubers.topShared > 0
        ? `más con ${shortPersonName(cubers.topName)} (${formatInt(cubers.topShared)})`
        : undefined,
  };
}

function goalsHighlight(source: ShareHighlightSource): ShareHighlight | null {
  const goals = source.goals;
  if (!goals || goals.total <= 0) return null;
  return {
    id: "goals",
    label: goals.total === 1 ? "Meta" : "Metas",
    value: `${formatInt(goals.achieved)}/${formatInt(goals.total)}`,
    detail: "cumplidas",
  };
}

function unofficialHighlight(
  source: ShareHighlightSource,
): ShareHighlight | null {
  const unofficial = source.unofficial;
  if (!unofficial || unofficial.resultCount <= 0) return null;
  return {
    id: "unofficial",
    label: "No oficiales",
    value: formatInt(unofficial.competitionCount),
    detail: `${formatInt(unofficial.resultCount)} ${
      unofficial.resultCount === 1 ? "resultado" : "resultados"
    }`,
  };
}

function bestPrHighlight(source: ShareHighlightSource): ShareHighlight | null {
  const best = source.bestPrImprovement;
  if (!best) return null;
  const formatted =
    formatAttemptValue(best.eventId, best.improvement, best.type) ??
    String(best.improvement);
  return {
    id: "best-pr",
    label: "Mejor mejora",
    value: formatted,
    detail: `${best.eventName} · ${best.improvementPercent.toFixed(1)}%`,
  };
}

function achievementsHighlight(
  source: ShareHighlightSource,
): ShareHighlight | null {
  const count = source.achievementsCount ?? 0;
  if (count <= 0) return null;
  return {
    id: "achievements",
    label: count === 1 ? "Logro" : "Logros",
    value: formatInt(count),
    detail: "desbloqueados",
    tone: "gold",
  };
}

/**
 * Single overview story card: merge former cover + numbers + extras, capped.
 */
export function buildOverviewHighlights(
  source: ShareHighlightSource,
): ShareHighlight[] {
  return take(
    [
      competitionsHighlight(source),
      podiumsHighlight(source),
      prsHighlight(source),
      solvesHighlight(source),
      recordsHighlight(source),
      achievementsHighlight(source),
      kinchHighlight(source),
      mollerzHighlight(source),
      goalsHighlight(source),
      cubersHighlight(source),
      travelHighlight(source),
      prStreakHighlight(source),
      statesHighlight(source),
      championshipHighlight(source),
      unofficialHighlight(source),
      bestPrHighlight(source),
      staffHighlight(source),
      eventsHighlight(source),
    ].filter((h): h is ShareHighlight => h != null),
    MAX_OVERVIEW_HIGHLIGHTS,
  );
}

export function pickBestPrImprovement(args: {
  singleImprovements: Array<{
    eventId: string;
    eventName: string;
    improvement: number | null;
    improvementPercent: number | null;
  }>;
  averageImprovements: Array<{
    eventId: string;
    eventName: string;
    improvement: number | null;
    improvementPercent: number | null;
  }>;
}): SharePrImprovement | null {
  const candidates: SharePrImprovement[] = [];

  for (const row of args.singleImprovements) {
    if (row.improvement == null || row.improvementPercent == null) continue;
    if (row.improvement <= 0 || row.improvementPercent <= 0) continue;
    candidates.push({
      eventId: row.eventId,
      eventName: row.eventName,
      type: "single",
      improvement: row.improvement,
      improvementPercent: row.improvementPercent,
    });
  }
  for (const row of args.averageImprovements) {
    if (row.improvement == null || row.improvementPercent == null) continue;
    if (row.improvement <= 0 || row.improvementPercent <= 0) continue;
    candidates.push({
      eventId: row.eventId,
      eventName: row.eventName,
      type: "average",
      improvement: row.improvement,
      improvementPercent: row.improvementPercent,
    });
  }

  if (candidates.length === 0) return null;

  candidates.sort(
    (a, b) =>
      b.improvementPercent - a.improvementPercent ||
      b.improvement - a.improvement,
  );
  return candidates[0] ?? null;
}

export function buildShareCardData(args: {
  name: string;
  wcaId: string;
  year: number;
  avatarUrl?: string | null;
  source: ShareHighlightSource;
}): ShareCardData {
  return {
    name: args.name,
    wcaId: args.wcaId,
    year: args.year,
    avatarUrl: args.avatarUrl,
    highlights: buildOverviewHighlights(args.source),
  };
}
