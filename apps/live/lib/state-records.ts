import { REGIONAL_RECORD_MARKERS } from "@workspace/shared/mark-state-records";
import type { EnrichedLiveCompetitor, LiveResult } from "./types";

const REGIONAL_SET = new Set<string>(REGIONAL_RECORD_MARKERS);

export type StateBestMap = Map<string, number>;

export type LiveResultRecordTags = {
  single_record_tag: string | null;
  average_record_tag: string | null;
  stateSingleRecord: string | null;
  stateAverageRecord: string | null;
  femaleSingleRecord: string | null;
  femaleAverageRecord: string | null;
};

export type FemaleRecordBests = {
  nationalSingleBest: number | null;
  nationalAverageBest: number | null;
  stateSingleBests: StateBestMap;
  stateAverageBests: StateBestMap;
};

function isRegionalTag(tag: string | null | undefined): boolean {
  if (tag == null) return false;
  return REGIONAL_SET.has(tag.trim());
}

/**
 * Whether `value` ties or beats the current state best (WCA encoding: lower is
 * better for both normal events and 333mbf ranks). Invalid/DNF/DNS never SR.
 */
export function beatsOrTiesStateBest(
  value: number,
  currentBest: number | null | undefined,
): boolean {
  if (value <= 0) return false;
  if (currentBest == null) return true;
  return value <= currentBest;
}

export function liveStateRecordTag(
  value: number,
  wcaRegionalTag: string | null | undefined,
  currentBest: number | null | undefined,
): "SR" | null {
  if (isRegionalTag(wcaRegionalTag)) return null;
  if (!beatsOrTiesStateBest(value, currentBest)) return null;
  return "SR";
}

/**
 * Unofficial female national (FNR) or state (FSR) record tag.
 * Suppressed when an official tag (WR/NAR/NR/SR) already applies.
 * FNR takes precedence over FSR.
 */
export function liveFemaleRecordTag(
  value: number,
  isFemale: boolean,
  countryIso2: string | null | undefined,
  wcaRegionalTag: string | null | undefined,
  stateRecordTag: string | null | undefined,
  femaleNationalBest: number | null | undefined,
  femaleStateBest: number | null | undefined,
  hasState: boolean,
): "FNR" | "FSR" | null {
  if (!isFemale || value <= 0) return null;
  if (isRegionalTag(wcaRegionalTag) || stateRecordTag === "SR") return null;
  if (
    countryIso2?.toUpperCase() === "MX" &&
    beatsOrTiesStateBest(value, femaleNationalBest)
  ) {
    return "FNR";
  }
  if (hasState && beatsOrTiesStateBest(value, femaleStateBest)) {
    return "FSR";
  }
  return null;
}

export function attachLiveStateRecords(
  results: LiveResult[],
  competitorsByRegistrationId: Map<number, EnrichedLiveCompetitor>,
  singleBests: StateBestMap,
  averageBests: StateBestMap,
  femaleBests?: FemaleRecordBests,
): LiveResultRecordTags[] {
  return results.map((result) => {
    const competitor = competitorsByRegistrationId.get(result.registration_id);
    const stateId = competitor?.stateId ?? null;
    const isFemale = competitor?.gender === "f";

    const singleBest = stateId ? singleBests.get(stateId) : undefined;
    const averageBest = stateId ? averageBests.get(stateId) : undefined;

    const stateSingleRecord = stateId
      ? liveStateRecordTag(result.best, result.single_record_tag, singleBest)
      : null;
    const stateAverageRecord = stateId
      ? liveStateRecordTag(
          result.average,
          result.average_record_tag,
          averageBest,
        )
      : null;

    const femaleSingleRecord = femaleBests
      ? liveFemaleRecordTag(
          result.best,
          isFemale,
          competitor?.country_iso2,
          result.single_record_tag,
          stateSingleRecord,
          femaleBests.nationalSingleBest,
          stateId ? femaleBests.stateSingleBests.get(stateId) : undefined,
          Boolean(stateId),
        )
      : null;
    const femaleAverageRecord = femaleBests
      ? liveFemaleRecordTag(
          result.average,
          isFemale,
          competitor?.country_iso2,
          result.average_record_tag,
          stateAverageRecord,
          femaleBests.nationalAverageBest,
          stateId ? femaleBests.stateAverageBests.get(stateId) : undefined,
          Boolean(stateId),
        )
      : null;

    return {
      single_record_tag: result.single_record_tag,
      average_record_tag: result.average_record_tag,
      stateSingleRecord,
      stateAverageRecord,
      femaleSingleRecord,
      femaleAverageRecord,
    };
  });
}
