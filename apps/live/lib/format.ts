import { eventNames } from "@workspace/shared/events";
import { medalPlace, type MedalPlace } from "@workspace/shared/podium";
import { formatAttemptValue } from "@workspace/shared/result-format";

const ROUND_ID_RE = /^(.+)-r(\d+)$/;

export function parseLiveRoundId(
  roundId: string,
): { eventId: string; roundNumber: number } | null {
  const match = ROUND_ID_RE.exec(roundId);
  if (!match) return null;
  return {
    eventId: match[1]!,
    roundNumber: Number(match[2]),
  };
}

export function liveRoundEventId(roundId: string): string {
  return parseLiveRoundId(roundId)?.eventId ?? roundId;
}

export function liveRoundLabel(roundId: string): string {
  const parsed = parseLiveRoundId(roundId);
  if (!parsed) return roundId;
  const eventName = eventNames[parsed.eventId] ?? parsed.eventId;
  return `${eventName} · Ronda ${parsed.roundNumber}`;
}

/** Round-only label when the event name is already shown nearby. */
export function liveRoundNumberLabel(roundId: string): string {
  const parsed = parseLiveRoundId(roundId);
  if (!parsed) return roundId;
  return `Ronda ${parsed.roundNumber}`;
}

export function liveRoundStateLabel(state: string): string {
  switch (state) {
    case "open":
      return "En curso";
    case "locked":
      return "Cerrada";
    case "ready":
      return "Lista";
    case "pending":
      return "Pendiente";
    default:
      return state;
  }
}

type LiveRoundCountFields = {
  state: string;
  completed_competitors?: number | null;
  total_competitors?: number | null;
};

/**
 * WCA's live rounds list often omits `completed_competitors` for locked
 * rounds while still sending `total_competitors`. Treat that as fully
 * complete so the list does not show "0/N resultados".
 */
export function liveRoundCompletedCount(round: LiveRoundCountFields): number {
  if (round.completed_competitors != null) {
    return round.completed_competitors;
  }
  if (round.state === "locked") {
    return round.total_competitors ?? 0;
  }
  return 0;
}

/**
 * WCA `open` means the round was opened for scoretaking and is not locked —
 * finals often stay `open` forever after N/N, and organizers commonly open
 * future rounds early at 0/N. For spectators, only open rounds that have
 * started receiving results and are not finished count as in progress.
 */
export function isLiveRoundInProgress(round: LiveRoundCountFields): boolean {
  if (round.state !== "open") return false;
  const total = round.total_competitors ?? 0;
  if (total <= 0) return false;
  const completed = liveRoundCompletedCount(round);
  return completed > 0 && completed < total;
}

/**
 * True when every competitor has a result (locked, or open at N/N). Finals often
 * stay `open` after completion, so locked alone is not enough.
 */
export function isLiveRoundFinished(round: LiveRoundCountFields): boolean {
  if (round.state === "locked") return true;
  const total = round.total_competitors ?? 0;
  if (total <= 0) return false;
  return liveRoundCompletedCount(round) >= total;
}

/** Spectator-facing badge label (not raw WCA lifecycle state). */
export function liveRoundSpectatorLabel(round: LiveRoundCountFields): string {
  if (isLiveRoundInProgress(round)) return "En curso";
  if (round.state === "locked") return "Cerrada";
  if (round.state === "open") {
    if (isLiveRoundFinished(round)) return "Completada";
    return "Abierta";
  }
  return liveRoundStateLabel(round.state);
}

export function formatLiveResultValue(
  eventId: string,
  value: number | null | undefined,
  resultType: "single" | "average" = "single",
): string {
  if (value == null || value === 0) return "—";
  return formatAttemptValue(eventId, value, resultType) ?? "—";
}

export function formatRecordTag(tag: string | null | undefined): string | null {
  if (!tag) return null;
  return tag;
}

type LiveAdvancementFields = {
  advancing: boolean;
  advancing_questionable: boolean;
};

type LivePlaceFields = {
  local_pos?: number | null;
  global_pos?: number | null;
};

/** Confirmed green once the round is settled; yellow while still provisional. */
export type LiveAdvancementStatus = "confirmed" | "provisional" | null;

export function liveResultAdvancementStatus(
  result: LiveAdvancementFields,
): LiveAdvancementStatus {
  if (result.advancing) return "confirmed";
  if (result.advancing_questionable) return "provisional";
  return null;
}

export function countLiveAdvancing(
  results: readonly LiveAdvancementFields[],
): number {
  return results.filter((r) => r.advancing || r.advancing_questionable).length;
}

export function liveAdvancementSummary(
  results: readonly LiveAdvancementFields[],
): { count: number; provisional: boolean } | null {
  const count = countLiveAdvancing(results);
  if (count <= 0) return null;
  const provisional = results.some((r) => r.advancing_questionable);
  return { count, provisional };
}

/**
 * True when no later round exists for the same event in `roundIds`.
 * Returns false if the list is empty so we do not treat every round as a
 * final before the rounds payload has loaded.
 */
export function isLiveFinalRound(
  roundId: string,
  roundIds: readonly string[],
): boolean {
  if (roundIds.length === 0) return false;
  const parsed = parseLiveRoundId(roundId);
  if (!parsed) return false;
  return !roundIds.some((id) => {
    const other = parseLiveRoundId(id);
    return (
      other != null &&
      other.eventId === parsed.eventId &&
      other.roundNumber > parsed.roundNumber
    );
  });
}

/**
 * True when no earlier round exists for the same event in `roundIds`.
 * Returns false if the list is empty.
 */
export function isLiveFirstRound(
  roundId: string,
  roundIds: readonly string[],
): boolean {
  if (roundIds.length === 0) return false;
  const parsed = parseLiveRoundId(roundId);
  if (!parsed) return false;
  return !roundIds.some((id) => {
    const other = parseLiveRoundId(id);
    return (
      other != null &&
      other.eventId === parsed.eventId &&
      other.roundNumber < parsed.roundNumber
    );
  });
}

export type LiveMedalPlace = MedalPlace;

/** True when at least one competitor still has no place assigned. */
export function liveRoundHasPendingPlaces(
  results: readonly LivePlaceFields[],
): boolean {
  return results.some((r) => (r.local_pos ?? r.global_pos) == null);
}

/**
 * Fallback when round count fields are missing/stale: every row has a place and
 * nobody is only provisionally advancing. Confirmed `advancing` can linger on
 * finished finals, so it is intentionally ignored here.
 */
export function isLiveRoundResultsSettled(
  results: readonly (LivePlaceFields & LiveAdvancementFields)[],
): boolean {
  if (results.length === 0) return false;
  if (liveRoundHasPendingPlaces(results)) return false;
  return !results.some((r) => r.advancing_questionable);
}

/**
 * Whether spectators should treat the round as done (share enabled, final medals).
 * Trusts in-progress counts when present; otherwise falls back to settled results.
 */
export function isLiveRoundCompleteForUi(
  round: LiveRoundCountFields,
  results: readonly (LivePlaceFields & LiveAdvancementFields)[],
): boolean {
  if (isLiveRoundInProgress(round)) return false;
  if (isLiveRoundFinished(round)) return true;
  return isLiveRoundResultsSettled(results);
}

/**
 * Podium place for settled finals only. While any places are still pending,
 * return null so leaders are not colored as winners mid-round.
 */
export function liveMedalPlace(
  place: number | null | undefined,
  options?: { hasPendingPlaces?: boolean },
): LiveMedalPlace | null {
  if (options?.hasPendingPlaces) return null;
  return medalPlace(place);
}

/**
 * Place-cell highlight for live tables.
 *
 * While a final is still open, WCA advancing flags win (confirmed → green,
 * provisional → yellow). Once the round is finished, medal colors win even if
 * WCA still leaves `advancing: true` on the podium.
 */
export function livePlaceHighlight(
  result: LiveAdvancementFields,
  place: number | null | undefined,
  options: {
    isFinal: boolean;
    hasPendingPlaces?: boolean;
    /** True when the round is complete (counts N/N, locked, or results settled). */
    isFinished?: boolean;
  },
): {
  advancement: LiveAdvancementStatus;
  medal: LiveMedalPlace | null;
} {
  if (options.isFinal && options.isFinished) {
    return {
      advancement: null,
      medal: liveMedalPlace(place, {
        hasPendingPlaces: options.hasPendingPlaces,
      }),
    };
  }

  const advancement = liveResultAdvancementStatus(result);
  if (advancement) {
    return { advancement, medal: null };
  }
  return {
    advancement: null,
    medal: options.isFinal
      ? liveMedalPlace(place, {
          hasPendingPlaces: options.hasPendingPlaces,
        })
      : null,
  };
}
