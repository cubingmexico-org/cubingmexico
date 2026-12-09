import { createSuggestion } from "./create-suggestion";
import { buildStaffMentionItems } from "@/lib/certificates/staff-mentions";

const BASE_ITEMS = [
  "Competidor",
  "Competencia",
  "Fecha",
  "Ciudad",
  "Evento (tabla)",
  "Resultado (tabla)",
  "Posición (tabla)",
] as const;

export function createParticipationSuggestion(staff: {
  delegates: { name: string }[];
  organizers: { name: string }[];
}) {
  return createSuggestion([...buildStaffMentionItems(staff), ...BASE_ITEMS]);
}

/** Static fallback without per-person staff (tests / SSR). */
export default createSuggestion(["Delegados", "Organizadores", ...BASE_ITEMS]);
