import {
  formatInt,
  MAX_OVERVIEW_HIGHLIGHTS,
  type ShareHighlight,
} from "../../../../_lib/share-types";

export type {
  ShareHighlight,
  ShareHighlightTone,
} from "../../../../_lib/share-types";

/** Minimal summary fields needed to build community/sponsor share-card highlights. */
export type GroupShareHighlightSource = {
  season: {
    activeMembers: number;
    competitionCount: number;
  };
  biggestTurnout: {
    memberCount: number;
  } | null;
  debuts: number;
  dominantEvents: Array<{
    eventName: string;
    total: number;
    gold: number;
  }>;
  foreign: {
    competitorCount: number;
  };
  visitedStates: {
    competitorCount: number;
    byState: unknown[];
  };
  personalRecords: {
    total: number;
    single: number;
    average: number;
  };
  podiums: {
    total: number;
    gold: number;
    silver: number;
    bronze: number;
  };
  records: {
    wr: number;
    nar: number;
    nr: number;
    sr: number;
  };
};

/**
 * Pick up to 10 non-zero highlight stats in priority order for the
 * community/sponsor share card.
 */
export function getGroupShareHighlights(
  source: GroupShareHighlightSource,
): ShareHighlight[] {
  const highlights: ShareHighlight[] = [];

  const push = (h: ShareHighlight) => {
    if (highlights.length < MAX_OVERVIEW_HIGHLIGHTS) highlights.push(h);
  };

  if (source.season.activeMembers > 0) {
    push({
      id: "active-members",
      label: source.season.activeMembers === 1 ? "Miembro" : "Miembros",
      value: formatInt(source.season.activeMembers),
      detail:
        source.season.competitionCount > 0
          ? `${formatInt(source.season.competitionCount)} ${
              source.season.competitionCount === 1
                ? "competencia"
                : "competencias"
            }`
          : undefined,
    });
  }

  if (source.podiums.total > 0) {
    const { gold, silver, bronze } = source.podiums;
    const medals = [
      gold > 0 ? `${formatInt(gold)} oro` : null,
      silver > 0 ? `${formatInt(silver)} plata` : null,
      bronze > 0 ? `${formatInt(bronze)} bronce` : null,
    ].filter(Boolean);
    push({
      id: "podiums",
      label: source.podiums.total === 1 ? "Podio" : "Podios",
      value: formatInt(source.podiums.total),
      detail: medals.length > 0 ? medals.join(" · ") : undefined,
      tone: "gold",
    });
  }

  if (source.personalRecords.total > 0) {
    const { single, average } = source.personalRecords;
    const parts = [
      single > 0
        ? `${formatInt(single)} ${single === 1 ? "single" : "singles"}`
        : null,
      average > 0
        ? `${formatInt(average)} ${average === 1 ? "average" : "averages"}`
        : null,
    ].filter(Boolean);
    push({
      id: "prs",
      label: source.personalRecords.total === 1 ? "PR" : "PRs",
      value: formatInt(source.personalRecords.total),
      detail: parts.length > 0 ? parts.join(" · ") : undefined,
    });
  }

  if (source.biggestTurnout && source.biggestTurnout.memberCount >= 2) {
    push({
      id: "turnout",
      label: "Mayor reunión",
      value: formatInt(source.biggestTurnout.memberCount),
      detail: "miembros en una competencia",
    });
  }

  if (source.records.sr > 0) {
    push({
      id: "sr",
      label: source.records.sr === 1 ? "SR" : "SRs",
      value: formatInt(source.records.sr),
    });
  }

  const regionalTotal =
    source.records.wr + source.records.nar + source.records.nr;
  if (regionalTotal > 0) {
    const parts: string[] = [];
    if (source.records.wr > 0) parts.push(`${formatInt(source.records.wr)} WR`);
    if (source.records.nar > 0)
      parts.push(`${formatInt(source.records.nar)} NAR`);
    if (source.records.nr > 0) parts.push(`${formatInt(source.records.nr)} NR`);
    push({
      id: "regional-records",
      label: regionalTotal === 1 ? "Récord" : "Récords",
      value: formatInt(regionalTotal),
      detail: parts.join(" · "),
    });
  }

  if (source.debuts > 0) {
    push({
      id: "debuts",
      label: source.debuts === 1 ? "Debutante" : "Debutantes",
      value: formatInt(source.debuts),
      detail: "en la WCA",
    });
  }

  const topEvent = source.dominantEvents[0];
  if (topEvent && topEvent.total > 0) {
    push({
      id: "dominant-event",
      label: topEvent.eventName,
      value: formatInt(topEvent.total),
      detail:
        topEvent.gold > 0
          ? `${formatInt(topEvent.gold)} oro · podios`
          : "podios",
      tone: "gold",
    });
  }

  if (source.visitedStates.byState.length > 0) {
    push({
      id: "visited-states",
      label: source.visitedStates.byState.length === 1 ? "Estado" : "Estados",
      value: formatInt(source.visitedStates.byState.length),
      detail:
        source.visitedStates.competitorCount > 0
          ? `${formatInt(source.visitedStates.competitorCount)} ${
              source.visitedStates.competitorCount === 1
                ? "miembro"
                : "miembros"
            }`
          : "visitados",
    });
  }

  if (source.foreign.competitorCount > 0) {
    push({
      id: "foreign",
      label: source.foreign.competitorCount === 1 ? "Viajero" : "Viajeros",
      value: formatInt(source.foreign.competitorCount),
      detail: "en competencias extranjeras",
    });
  }

  return highlights;
}

export type GroupShareCardData = {
  name: string;
  groupId: string;
  kind: "community" | "sponsor";
  regionLabel: string | null;
  image: string | null;
  year: number;
  highlights: ShareHighlight[];
};
