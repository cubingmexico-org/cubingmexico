import { createSuggestion } from "./create-suggestion";
import { buildStaffMentionItems } from "@/lib/certificates/staff-mentions";

const BASE_ITEMS = [
  "Medalla",
  "Competidor",
  "Posición (ordinal con texto)",
  "Posición (ordinal)",
  "Posición (cardinal)",
  "Evento",
  "Resultado",
  "Tipo de resultado",
  "Competencia",
  "Fecha",
  "Ciudad",
] as const;

export function createPodiumSuggestion(staff: {
  delegates: { name: string }[];
  organizers: { name: string }[];
}) {
  return createSuggestion([...buildStaffMentionItems(staff), ...BASE_ITEMS]);
}

/** Static fallback without per-person staff (tests / SSR). */
export default createSuggestion(["Delegados", "Organizadores", ...BASE_ITEMS]);
