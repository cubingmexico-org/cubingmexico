import {
  podiumPredicate,
  type AgeCriteria,
  type NewcomerCriteria,
  type PodiumCriteria,
} from "@workspace/shared/podium";
import { genderByRegistrantId } from "@workspace/shared/wcif-persons";
import type { LivePodiumInclude } from "./aggregate";
import type { EnrichedLiveCompetitor } from "./types";

/** A podium variant with the data the server needs to compute it. */
export type PodiumFilter =
  | { kind: "female" }
  | ({ kind: "newcomer" } & NewcomerCriteria)
  | ({ kind: "age" } & AgeCriteria);

function criteriaFor(filter: PodiumFilter): PodiumCriteria {
  switch (filter.kind) {
    case "female":
      return { gender: "f" };
    case "newcomer":
      return { newcomer: filter };
    case "age":
      return { age: filter };
  }
}

/**
 * Turns a filter into the predicate the podium builder uses. Live competitors
 * carry no gender, so it comes from the public WCIF.
 */
export function podiumInclude(
  filter: PodiumFilter,
  publicWcif: unknown,
): LivePodiumInclude {
  const genders =
    filter.kind === "female" ? genderByRegistrantId(publicWcif) : null;
  const include = podiumPredicate(criteriaFor(filter));
  return (competitor: EnrichedLiveCompetitor | null) =>
    competitor != null &&
    include({
      registrantId: competitor.registrant_id,
      wcaId: competitor.wca_id,
      countryIso2: competitor.country_iso2,
      gender: genders?.get(competitor.registrant_id) ?? null,
    });
}
