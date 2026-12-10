import type { LiveWcifPerson } from "./wcif-persons";

/** URL segment for a competitor: WCA ID, or `r-{registrantId}` without one. */
export function competitorPersonId(person: LiveWcifPerson): string {
  if (person.wcaId) return person.wcaId;
  return `r-${person.registrantId}`;
}

export function parseCompetitorPersonId(personId: string): {
  wcaId: string | null;
  registrantId: number | null;
} {
  const trimmed = personId.trim();
  if (!trimmed) {
    return { wcaId: null, registrantId: null };
  }

  const registrantMatch = /^r-(\d+)$/i.exec(trimmed);
  if (registrantMatch) {
    const id = Number(registrantMatch[1]);
    return {
      wcaId: null,
      registrantId: Number.isFinite(id) && id > 0 ? id : null,
    };
  }

  return { wcaId: trimmed, registrantId: null };
}

export function selectionPersonId(selected: {
  wcaId: string | null;
  registrantId: number | null;
}): string {
  if (selected.wcaId) return selected.wcaId;
  if (selected.registrantId != null) return `r-${selected.registrantId}`;
  return "";
}

/** Link to a competitor's page in the live app, falling back to the registrant ID without a WCA ID. */
export function liveCompetitorHref(
  competitionId: string,
  competitor: { wca_id: string | null; registrant_id: number },
): string {
  const key = competitor.wca_id ?? `r-${competitor.registrant_id}`;
  return `/${encodeURIComponent(competitionId)}/competitors/${encodeURIComponent(key)}`;
}
