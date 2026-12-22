import type { EnrichedLiveCompetitor, LiveResult } from "./types";

/**
 * Competitions held on the same calendar day (regulation 9i2) must be judged
 * together: only the best result of the day keeps a record tag. WCA Live tags
 * each competition on its own, so we drop tags that a strictly better result
 * from another same-day competition already supersedes. Ties keep their tags.
 */

export type RecordResultType = "single" | "average";

/** A result from another competition on the same day, reduced to what matters. */
export type SameDayReferenceEntry = {
  competitionId: string;
  eventId: string;
  /** Local end date of the round (YYYY-MM-DD). */
  dayKey: string;
  type: RecordResultType;
  value: number;
  countryIso2: string;
  stateId: string | null;
  /** WCA Live regional tag (NR / NAR / WR) on that result, if any. */
  regionalTag: string | null;
  /** Whether that result is a state record candidate (SR tag). */
  stateRecord: boolean;
  /** Competitor gender ("m" | "f" | "o") when known. */
  gender?: string | null;
  /** Unofficial female record candidate ("FNR" | "FSR") on that result, if any. */
  femaleRecord?: string | null;
};

export type SameDayRecordContext = {
  /** WCIF round id (`333-r1`) → local end date of the round. */
  dayKeyByRoundId: Record<string, string>;
  /** Results of other competitions that overlap with this one. */
  reference: SameDayReferenceEntry[];
};

const REGIONAL_TAG_RANK: Record<string, number> = { NR: 1, NAR: 2, WR: 3 };

function tagRank(tag: string | null | undefined): number {
  if (tag == null) return 0;
  return REGIONAL_TAG_RANK[tag.trim()] ?? 0;
}

/**
 * Drops NR/NAR/WR tags that a strictly better same-day result by a competitor
 * of the same country (tagged at the same level or higher) supersedes.
 */
export function demoteSameDayRegionalTags(
  results: LiveResult[],
  competitorsByRegistrationId: Map<number, EnrichedLiveCompetitor>,
  reference: SameDayReferenceEntry[],
): LiveResult[] {
  if (reference.length === 0) return results;

  const superseded = (
    type: RecordResultType,
    tag: string | null,
    value: number,
    countryIso2: string,
  ): boolean => {
    const rank = tagRank(tag);
    if (rank === 0 || value <= 0) return false;
    return reference.some(
      (entry) =>
        entry.type === type &&
        entry.countryIso2 === countryIso2 &&
        tagRank(entry.regionalTag) >= rank &&
        entry.value > 0 &&
        entry.value < value,
    );
  };

  return results.map((result) => {
    const countryIso2 =
      competitorsByRegistrationId.get(result.registration_id)?.country_iso2 ??
      "";
    if (!countryIso2) return result;

    const dropSingle = superseded(
      "single",
      result.single_record_tag,
      result.best,
      countryIso2,
    );
    const dropAverage = superseded(
      "average",
      result.average_record_tag,
      result.average,
      countryIso2,
    );
    if (!dropSingle && !dropAverage) return result;

    return {
      ...result,
      single_record_tag: dropSingle ? null : result.single_record_tag,
      average_record_tag: dropAverage ? null : result.average_record_tag,
    };
  });
}

/**
 * Drops SR tags when a strictly better same-day result from the same state
 * (another competition) already holds an SR candidacy or a regional record.
 */
export function demoteSameDayStateRecord(
  tag: "SR" | string | null,
  type: RecordResultType,
  value: number,
  stateId: string | null,
  reference: SameDayReferenceEntry[],
): string | null {
  if (tag !== "SR" || !stateId || value <= 0) return tag;
  const superseded = reference.some(
    (entry) =>
      entry.type === type &&
      entry.stateId === stateId &&
      (entry.stateRecord || tagRank(entry.regionalTag) > 0) &&
      entry.value > 0 &&
      entry.value < value,
  );
  return superseded ? null : tag;
}

/**
 * Drops FNR/FSR tags when a strictly better same-day result by another female
 * competitor (same country for FNR, same state for FSR) supersedes it.
 */
export function demoteSameDayFemaleRecord(
  tag: "FNR" | "FSR" | string | null | undefined,
  type: RecordResultType,
  value: number,
  stateId: string | null,
  reference: SameDayReferenceEntry[],
): string | null {
  if ((tag !== "FNR" && tag !== "FSR") || value <= 0) return tag ?? null;
  if (tag === "FNR") {
    const superseded = reference.some(
      (entry) =>
        entry.type === type &&
        entry.gender === "f" &&
        entry.countryIso2.toUpperCase() === "MX" &&
        entry.value > 0 &&
        entry.value < value,
    );
    return superseded ? null : tag;
  }
  if (!stateId) return tag;
  const superseded = reference.some(
    (entry) =>
      entry.type === type &&
      entry.gender === "f" &&
      entry.stateId === stateId &&
      entry.value > 0 &&
      entry.value < value,
  );
  return superseded ? null : tag;
}
