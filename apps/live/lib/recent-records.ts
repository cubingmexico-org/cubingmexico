import "server-only";

import { cacheLife, cacheTag } from "next/cache";
import {
  getInProgressLiveCompetitions,
  getRecentPastLiveCompetitions,
  type InProgressLiveCompetition,
} from "@workspace/shared/live-queries";
import type { LiveRecordEntry } from "./aggregate";
import { buildLiveRecordsPayload } from "./build-records-payload";
import type { LiveCompetitionMeta } from "./types";

export const MAX_RECENT_COMPETITIONS = 4;
export const MAX_RECENT_RECORDS = 20;

export type RecentLiveRecordEntry = LiveRecordEntry & {
  competitionId: string;
  competitionName: string;
  competitionEndDate: string;
  isInProgress: boolean;
};

const RECORD_STRENGTH: Record<string, number> = {
  WR: 0,
  CR: 1,
  NAR: 1,
  SAR: 1,
  ER: 1,
  AsR: 1,
  AfR: 1,
  OcR: 1,
  NR: 2,
  SR: 3,
  FNR: 4,
  FSR: 5,
};

function toIsoDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function competitionToLiveMeta(
  comp: InProgressLiveCompetition,
): LiveCompetitionMeta {
  return {
    id: comp.id,
    name: comp.name,
    scoretakingSoftware: null,
    startDate: toIsoDate(comp.startDate),
    endDate: toIsoDate(comp.endDate),
    city: comp.cityName,
    venue: null,
    registrationOpen: null,
    registrationClose: null,
    onTheSpotRegistration: false,
    registrationFull: false,
    cancelledAt: null,
    useWcaRegistration: true,
  };
}

function parseTimestamp(value: string | null | undefined): number {
  if (!value) return 0;
  const ms = Date.parse(value);
  return Number.isNaN(ms) ? 0 : ms;
}

export function compareRecentLiveRecords(
  a: RecentLiveRecordEntry,
  b: RecentLiveRecordEntry,
): number {
  const aTime =
    parseTimestamp(a.result.last_attempt_entered_at) ||
    parseTimestamp(a.competitionEndDate);
  const bTime =
    parseTimestamp(b.result.last_attempt_entered_at) ||
    parseTimestamp(b.competitionEndDate);
  if (bTime !== aTime) return bTime - aTime;

  const byEndDate = b.competitionEndDate.localeCompare(a.competitionEndDate);
  if (byEndDate !== 0) return byEndDate;

  const byStrength =
    (RECORD_STRENGTH[a.sortTag] ?? 99) - (RECORD_STRENGTH[b.sortTag] ?? 99);
  if (byStrength !== 0) return byStrength;

  const byEvent = a.eventId.localeCompare(b.eventId);
  if (byEvent !== 0) return byEvent;

  return a.resultType.localeCompare(b.resultType);
}

export async function aggregateRecentLiveRecords(
  inProgress: readonly InProgressLiveCompetition[],
  recent: readonly InProgressLiveCompetition[],
  loadRecords: (
    competitionId: string,
    meta: LiveCompetitionMeta,
  ) => Promise<{ records: LiveRecordEntry[] }> = buildLiveRecordsPayload,
  limit: number = MAX_RECENT_RECORDS,
): Promise<RecentLiveRecordEntry[]> {
  const seen = new Set<string>();
  const targets: { comp: InProgressLiveCompetition; isInProgress: boolean }[] =
    [];

  for (const comp of inProgress) {
    if (seen.has(comp.id)) continue;
    seen.add(comp.id);
    targets.push({ comp, isInProgress: true });
  }

  for (const comp of recent.slice(0, MAX_RECENT_COMPETITIONS)) {
    if (seen.has(comp.id)) continue;
    seen.add(comp.id);
    targets.push({ comp, isInProgress: false });
  }

  if (targets.length === 0) return [];

  const settled = await Promise.allSettled(
    targets.map(async ({ comp, isInProgress }) => {
      const meta = competitionToLiveMeta(comp);
      const payload = await loadRecords(comp.id, meta);
      const competitionEndDate = toIsoDate(comp.endDate);
      return payload.records.map<RecentLiveRecordEntry>((entry) => ({
        ...entry,
        competitionId: comp.id,
        competitionName: comp.name,
        competitionEndDate,
        isInProgress,
      }));
    }),
  );

  const entries: RecentLiveRecordEntry[] = [];
  for (const result of settled) {
    if (result.status === "fulfilled") {
      entries.push(...result.value);
    }
  }

  return entries.sort(compareRecentLiveRecords).slice(0, limit);
}

/**
 * Fetches recent live records across in-progress and the latest finished
 * Mexican competitions. Cached for a few minutes to bound WCA API fan-out.
 */
export async function getRecentLiveRecords(): Promise<RecentLiveRecordEntry[]> {
  "use cache";
  cacheLife("minutes");
  cacheTag("live-recent-records");

  const [inProgress, recent] = await Promise.all([
    getInProgressLiveCompetitions(),
    getRecentPastLiveCompetitions(),
  ]);

  return aggregateRecentLiveRecords(inProgress, recent);
}
