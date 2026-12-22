import { toDateKey } from "./record-date";

export const REGIONAL_RECORD_MARKERS = ["NR", "NAR", "WR"] as const;
const REGIONAL_RECORD_MARKER_SET = new Set<string>(REGIONAL_RECORD_MARKERS);

export const OFFICIAL_RECORD_MARKERS = ["NR", "NAR", "WR", "SR"] as const;
const OFFICIAL_RECORD_MARKER_SET = new Set<string>(OFFICIAL_RECORD_MARKERS);

export type StateRecordRow = {
  id: string;
  value: number;
  /** Effective 9i2 day: round local end date, else competition start_date */
  recordDate: Date | string;
  regionalRecord: string | null;
};

export type FemaleRecordRow = StateRecordRow & {
  stateRecord?: string | null;
  femaleRecord?: string | null;
};

function isRegionalRecord(marker: string | null | undefined): boolean {
  if (marker == null) return false;
  return REGIONAL_RECORD_MARKER_SET.has(marker.trim());
}

function hasBlockingRecord(row: FemaleRecordRow): boolean {
  if (isRegionalRecord(row.regionalRecord)) return true;
  if (
    row.stateRecord != null &&
    OFFICIAL_RECORD_MARKER_SET.has(row.stateRecord.trim())
  ) {
    return true;
  }
  if (row.femaleRecord != null && row.femaleRecord.trim() === "FNR") {
    return true;
  }
  return false;
}

/**
 * Tag FNR or FSR for chronological improvements among female competitors,
 * collapsing to the best value per calendar day (9i2) and skipping results
 * that already hold an official record (WR/NAR/NR/SR) or FNR.
 */
export function markFemaleRecords(rows: FemaleRecordRow[], outIds: string[]) {
  let bestSoFar: number | null = null;
  let dayKey: string | null = null;
  let dayCandidates: FemaleRecordRow[] = [];

  const flushDay = () => {
    if (dayCandidates.length === 0) {
      return;
    }

    const improvements = dayCandidates.filter(
      (row) => bestSoFar === null || row.value <= bestSoFar,
    );

    if (improvements.length === 0) {
      dayCandidates = [];
      return;
    }

    const dayBest = Math.min(...improvements.map((row) => row.value));

    for (const row of improvements) {
      if (row.value === dayBest && !hasBlockingRecord(row)) {
        outIds.push(row.id);
      }
    }

    bestSoFar = dayBest;
    dayCandidates = [];
  };

  for (const row of rows) {
    if (row.value <= 0) continue;

    const key = toDateKey(row.recordDate);

    if (dayKey !== null && key !== dayKey) {
      flushDay();
    }

    dayKey = key;
    dayCandidates.push(row);
  }

  flushDay();
}

/**
 * Tag SR for chronological improvements, collapsing to the best value per
 * calendar day (9i2) and skipping results that already hold NR/NAR/WR.
 */
export function markStateRecords(rows: StateRecordRow[], outIds: string[]) {
  let bestSoFar: number | null = null;
  let dayKey: string | null = null;
  let dayCandidates: StateRecordRow[] = [];

  const flushDay = () => {
    if (dayCandidates.length === 0) {
      return;
    }

    const improvements = dayCandidates.filter(
      (row) => bestSoFar === null || row.value <= bestSoFar,
    );

    if (improvements.length === 0) {
      dayCandidates = [];
      return;
    }

    const dayBest = Math.min(...improvements.map((row) => row.value));

    for (const row of improvements) {
      if (row.value === dayBest && !isRegionalRecord(row.regionalRecord)) {
        outIds.push(row.id);
      }
    }

    bestSoFar = dayBest;
    dayCandidates = [];
  };

  for (const row of rows) {
    if (row.value <= 0) continue;

    const key = toDateKey(row.recordDate);

    if (dayKey !== null && key !== dayKey) {
      flushDay();
    }

    dayKey = key;
    dayCandidates.push(row);
  }

  flushDay();
}
