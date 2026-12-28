import { wcaOrigin } from "@workspace/wca";

export type ScoretakingSoftware = "external" | "wca_live" | "internal";

/** Public origin of the live app (`apps/live`). Local default: http://localhost:3002 */
export function liveOrigin(): string {
  return (
    process.env.NEXT_PUBLIC_LIVE_URL || "https://live.cubingmexico.net"
  ).replace(/\/+$/, "");
}

/** Absolute URL on the live app. `path` must start with `/` (or be empty for the hub). */
export function liveUrl(path = ""): string {
  return `${liveOrigin()}${path}`;
}

/** Official WCA ILR spectator URL for a competition. */
export function wcaIlrLiveUrl(competitionId: string): string {
  return `${wcaOrigin()}/competitions/${competitionId}/live`;
}

/** WCA organizer form that creates an accepted on-the-spot registration. */
export function wcaOnTheSpotRegistrationUrl(competitionId: string): string {
  return `${wcaOrigin()}/competitions/${competitionId}/registrations/add`;
}

export type OnTheSpotRegistrationInput = {
  registrationOpen: string | null;
  registrationClose: string | null;
  onTheSpotRegistration: boolean;
  registrationFull: boolean;
  cancelledAt: string | null;
  useWcaRegistration: boolean;
  endDate: string | null;
};

export type OnTheSpotRegistrationStatus =
  | {
      allowed: true;
      reason: "registration_open" | "on_the_spot";
      message: string;
    }
  | {
      allowed: false;
      reason: "full" | "closed" | "not_open_yet" | "over" | "cancelled";
      message: string;
    };

function parseTime(value: string | null): number | null {
  if (!value) return null;
  const ms = Date.parse(value);
  return Number.isNaN(ms) ? null : ms;
}

/** WCA `probably_over?`: the calendar day after `end_date`. */
function isProbablyOver(endDate: string | null, now: Date): boolean {
  if (!endDate) return false;
  return endDate < now.toISOString().slice(0, 10);
}

function registrationCurrentlyOpen(
  input: OnTheSpotRegistrationInput,
  now: Date,
): boolean {
  if (!input.useWcaRegistration || input.cancelledAt) return false;
  const opensAt = parseTime(input.registrationOpen);
  if (opensAt != null && now.getTime() < opensAt) return false;
  const closesAt = parseTime(input.registrationClose);
  if (closesAt != null && closesAt < now.getTime()) return false;
  return true;
}

/**
 * Whether the WCA on-the-spot form should accept a walk-in, using the same
 * gates as `RegistrationsController#do_add`.
 */
export function onTheSpotRegistrationStatus(
  input: OnTheSpotRegistrationInput,
  now: Date = new Date(),
): OnTheSpotRegistrationStatus {
  if (input.cancelledAt) {
    return {
      allowed: false,
      reason: "cancelled",
      message: "La competencia está cancelada.",
    };
  }
  if (input.registrationFull) {
    return {
      allowed: false,
      reason: "full",
      message: "El cupo de competidores está lleno.",
    };
  }

  const currentlyOpen = registrationCurrentlyOpen(input, now);
  if (!currentlyOpen && !input.onTheSpotRegistration) {
    return {
      allowed: false,
      reason: "closed",
      message:
        "El registro está cerrado y la inscripción en el lugar no está habilitada.",
    };
  }

  const opensAt = parseTime(input.registrationOpen);
  if (opensAt != null && now.getTime() < opensAt) {
    return {
      allowed: false,
      reason: "not_open_yet",
      message: "El registro todavía no ha abierto.",
    };
  }

  if (isProbablyOver(input.endDate, now)) {
    return {
      allowed: false,
      reason: "over",
      message: "La competencia ya terminó.",
    };
  }

  if (currentlyOpen) {
    return {
      allowed: true,
      reason: "registration_open",
      message:
        "El registro está abierto. Puedes agregar competidores en la WCA.",
    };
  }

  return {
    allowed: true,
    reason: "on_the_spot",
    message:
      "La inscripción en el lugar está habilitada. Agrega al competidor en la WCA.",
  };
}

/** Legacy standalone WCA Live deep link. */
export function wcaClassicLiveUrl(competitionId: string): string {
  return `https://live.worldcubeassociation.org/link/competitions/${competitionId}`;
}

/** Cubing México spectator URL (absolute, on the live app). */
export function cubingMexicoLiveUrl(competitionId: string): string {
  return liveUrl(`/${competitionId}`);
}

/**
 * Pick the best official (WCA) deep link for scoretaking software.
 * Cubing México's own live page is separate and preferred in-app when in progress.
 */
export function officialLiveUrl(
  competitionId: string,
  scoretakingSoftware: ScoretakingSoftware | null | undefined,
): string {
  if (scoretakingSoftware === "wca_live") {
    return wcaClassicLiveUrl(competitionId);
  }
  if (scoretakingSoftware === "internal" || scoretakingSoftware == null) {
    return wcaIlrLiveUrl(competitionId);
  }
  return `${wcaOrigin()}/competitions/${competitionId}`;
}

/**
 * In-app "En vivo" link for the competitions table.
 * Always routes to Cubing México live.
 */
export function competitionsTableLiveHref(competitionId: string): string {
  return cubingMexicoLiveUrl(competitionId);
}

/**
 * Classic standalone WCA Live (not ILR). Cubing México live only works with
 * internal scoretaking; WCA Live is scheduled for deprecation in 2027.
 */
export function usesClassicWcaLive(
  scoretakingSoftware: ScoretakingSoftware | null | undefined,
): boolean {
  return scoretakingSoftware === "wca_live";
}

export function parseScoretakingSoftware(
  value: unknown,
): ScoretakingSoftware | null {
  if (value === "external" || value === "wca_live" || value === "internal") {
    return value;
  }
  return null;
}
