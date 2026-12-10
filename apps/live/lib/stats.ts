import { SINGLE_EVENTS } from "@workspace/shared/events";
import type { EnrichedLiveRoundDetails } from "./types";

export type EventBests = { single: number | null; average: number | null };

export type StatsCompetitor = {
  /** WCA ID, or `r-{registrantId}` for newcomers (matches the competitors list). */
  key: string;
  name: string;
  wcaId: string | null;
  countryIso2: string;
  stateId: string | null;
  stateName: string | null;
  /** Best single / average per event across every round of the competition. */
  events: Map<string, EventBests>;
};

/** WCA encoding: positive values only, lower is better (also for 333mbf). */
function better(current: number | null, candidate: number): number | null {
  if (candidate <= 0) return current;
  return current == null || candidate < current ? candidate : current;
}

/** Best single and average per competitor and event over all rounds. */
export function collectCompetitionBests(
  rounds: EnrichedLiveRoundDetails[],
): Map<string, StatsCompetitor> {
  const out = new Map<string, StatsCompetitor>();

  for (const round of rounds) {
    const competitors = new Map(round.competitors.map((c) => [c.id, c]));
    for (const result of round.results) {
      const competitor = competitors.get(result.registration_id);
      if (!competitor) continue;

      const key = competitor.wca_id ?? `r-${competitor.registrant_id}`;
      let entry = out.get(key);
      if (!entry) {
        entry = {
          key,
          name: competitor.name,
          wcaId: competitor.wca_id,
          countryIso2: competitor.country_iso2,
          stateId: competitor.stateId,
          stateName: competitor.stateName,
          events: new Map(),
        };
        out.set(key, entry);
      }

      const bests = entry.events.get(result.event_id) ?? {
        single: null,
        average: null,
      };
      bests.single = better(bests.single, result.best);
      bests.average = better(bests.average, result.average);
      entry.events.set(result.event_id, bests);
    }
  }

  return out;
}

// --- Personal records -------------------------------------------------------

/** Bests before the competition, by WCA ID and event. */
export type PriorBests = Map<string, Map<string, EventBests>>;

export type PersonalRecord = {
  eventId: string;
  type: "single" | "average";
  value: number;
  /** Previous PB; null the first time the person has a result in the event. */
  previous: number | null;
  /** Percentage improvement over the previous PB (null for first results / MBF). */
  improvementPct: number | null;
};

function improvementPct(
  eventId: string,
  previous: number,
  value: number,
): number | null {
  if (eventId === "333mbf" || previous <= 0) return null;
  return ((previous - value) / previous) * 100;
}

/**
 * PRs set in this competition: results that beat the person's prior best, or
 * a first result (single or average) in an event. Only Mexican competitors
 * with a WCA ID are evaluated: newcomers have no history and our database only
 * holds the history of Mexican persons.
 */
export function computePersonalRecords(
  competitor: StatsCompetitor,
  prior: PriorBests,
): PersonalRecord[] {
  if (!competitor.wcaId || competitor.countryIso2 !== "MX") return [];
  const priorByEvent = prior.get(competitor.wcaId);
  const out: PersonalRecord[] = [];

  for (const [eventId, bests] of competitor.events) {
    const before = priorByEvent?.get(eventId);

    for (const type of ["single", "average"] as const) {
      const value = bests[type];
      if (value == null) continue;
      const previous = before?.[type] ?? null;

      if (previous == null) {
        out.push({
          eventId,
          type,
          value,
          previous: null,
          improvementPct: null,
        });
        continue;
      }

      if (value < previous) {
        out.push({
          eventId,
          type,
          value,
          previous,
          improvementPct: improvementPct(eventId, previous, value),
        });
      }
    }
  }

  return out;
}

export type PrLeaderRow = {
  key: string;
  name: string;
  wcaId: string | null;
  countryIso2: string;
  stateId: string | null;
  stateName: string | null;
  prs: number;
  singlePrs: number;
  averagePrs: number;
  /** PRs that are a first result in an event (included in `prs`). */
  firstTimePrs: number;
  eventIds: string[];
};

export type ImprovementRow = {
  key: string;
  name: string;
  wcaId: string | null;
  eventId: string;
  type: "single" | "average";
  value: number;
  previous: number;
  improvementPct: number;
};

export function buildPrStats(
  competitors: StatsCompetitor[],
  prior: PriorBests,
): { leaders: PrLeaderRow[]; improvements: ImprovementRow[]; total: number } {
  const leaders: PrLeaderRow[] = [];
  const improvements: ImprovementRow[] = [];
  let total = 0;

  for (const competitor of competitors) {
    const prs = computePersonalRecords(competitor, prior);
    if (prs.length === 0) continue;
    total += prs.length;

    leaders.push({
      key: competitor.key,
      name: competitor.name,
      wcaId: competitor.wcaId,
      countryIso2: competitor.countryIso2,
      stateId: competitor.stateId,
      stateName: competitor.stateName,
      prs: prs.length,
      singlePrs: prs.filter((p) => p.type === "single").length,
      averagePrs: prs.filter((p) => p.type === "average").length,
      firstTimePrs: prs.filter((p) => p.previous == null).length,
      eventIds: [...new Set(prs.map((p) => p.eventId))],
    });

    for (const pr of prs) {
      if (pr.previous == null || pr.improvementPct == null) continue;
      improvements.push({
        key: competitor.key,
        name: competitor.name,
        wcaId: competitor.wcaId,
        eventId: pr.eventId,
        type: pr.type,
        value: pr.value,
        previous: pr.previous,
        improvementPct: pr.improvementPct,
      });
    }
  }

  leaders.sort(
    (a, b) =>
      b.prs - a.prs ||
      a.firstTimePrs - b.firstTimePrs ||
      a.name.localeCompare(b.name, "es"),
  );
  improvements.sort((a, b) => b.improvementPct - a.improvementPct);

  return { leaders, improvements, total };
}

// --- Kinch ------------------------------------------------------------------

export type NationalBests = {
  single: Map<string, number>;
  average: Map<string, number>;
};

export type KinchRow = {
  key: string;
  rank: number;
  name: string;
  wcaId: string | null;
  stateId: string | null;
  stateName: string | null;
  overall: number;
  /** Ratio (0-100) per event. */
  events: Record<string, number>;
};

export function mbfScore(value: number): number {
  const str = value.toString().padStart(9, "0");
  const dd = Number(str.slice(0, 2));
  const ttttt = Number(str.slice(2, 7));
  return 99 - dd + (1 - ttttt / 3600);
}

export function kinchRatio(
  eventId: string,
  pb: number | null | undefined,
  nr: number | null | undefined,
): number {
  if (!pb || !nr || pb <= 0 || nr <= 0) return 0;
  if (eventId === "333mbf") {
    const pbScore = mbfScore(pb);
    const nrScore = mbfScore(nr);
    return nrScore === 0 ? 0 : (pbScore / nrScore) * 100;
  }
  return (nr / pb) * 100;
}

function minPositive(
  a: number | null | undefined,
  b: number | null | undefined,
): number | null {
  const values = [a, b].filter((v): v is number => v != null && v > 0);
  return values.length === 0 ? null : Math.min(...values);
}

const SINGLE_EVENT_SET = new Set<string>(SINGLE_EVENTS);

/**
 * Kinch scores (same model as the national Kinch ranks: average of
 * NR/PB ratios over all official events; singles for blind/FMC/MBF events),
 * using each competitor's PBs merged with their results in this competition.
 * The national records are merged too, so a record set here counts as 100.
 */
export function computeKinchRows({
  competitors,
  dbPbs,
  nationalBests,
  kinchEventIds,
}: {
  /** Mexican competitors of the competition. */
  competitors: StatsCompetitor[];
  /** PBs from the rankings tables by WCA ID. */
  dbPbs: PriorBests;
  nationalBests: NationalBests;
  kinchEventIds: string[];
}): KinchRow[] {
  if (kinchEventIds.length === 0) return [];

  const nr = {
    single: new Map(nationalBests.single),
    average: new Map(nationalBests.average),
  };
  for (const competitor of competitors) {
    for (const [eventId, bests] of competitor.events) {
      const single = minPositive(nr.single.get(eventId), bests.single);
      if (single != null) nr.single.set(eventId, single);
      const average = minPositive(nr.average.get(eventId), bests.average);
      if (average != null) nr.average.set(eventId, average);
    }
  }

  const rows = competitors.map((competitor) => {
    const dbEvents = competitor.wcaId ? dbPbs.get(competitor.wcaId) : undefined;
    const events: Record<string, number> = {};
    let sum = 0;

    for (const eventId of kinchEventIds) {
      const useSingle = SINGLE_EVENT_SET.has(eventId);
      const type = useSingle ? "single" : "average";
      const pb = minPositive(
        dbEvents?.get(eventId)?.[type],
        competitor.events.get(eventId)?.[type],
      );
      const ratio = kinchRatio(eventId, pb, nr[type].get(eventId));
      events[eventId] = ratio;
      sum += ratio;
    }

    return {
      key: competitor.key,
      name: competitor.name,
      wcaId: competitor.wcaId,
      stateId: competitor.stateId,
      stateName: competitor.stateName,
      overall: sum / kinchEventIds.length,
      events,
    };
  });

  rows.sort(
    (a, b) => b.overall - a.overall || a.name.localeCompare(b.name, "es"),
  );

  let previous: { overall: number; rank: number } | null = null;
  return rows.map((row, index) => {
    const rank =
      previous && previous.overall === row.overall ? previous.rank : index + 1;
    previous = { overall: row.overall, rank };
    return { ...row, rank };
  });
}
