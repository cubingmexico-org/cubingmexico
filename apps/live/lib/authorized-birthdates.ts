import {
  getAuthorizedWcif,
  requireWcaAccessToken,
} from "@workspace/shared/wca-wcif";
import { birthdatesByRegistrantId } from "@workspace/shared/wcif-persons";

/**
 * Birthdates come from the authorized WCIF, which only organizers and
 * delegates can read. Polling would otherwise hit the WCA every few seconds,
 * so a short in-process cache keeps the request rate down. Callers must check
 * access before reading from it.
 */
const TTL_MS = 5 * 60_000;
const cache = new Map<
  string,
  { at: number; birthdates: Map<number, string> }
>();

/** registrantId → birthdate for one competition, read with the signed-in user's WCA token. */
export async function getAuthorizedBirthdates(
  competitionId: string,
): Promise<Map<number, string>> {
  const cached = cache.get(competitionId);
  if (cached && Date.now() - cached.at < TTL_MS) return cached.birthdates;

  const token = await requireWcaAccessToken();
  const wcif = await getAuthorizedWcif(competitionId, token);
  const birthdates = birthdatesByRegistrantId(wcif);
  cache.set(competitionId, { at: Date.now(), birthdates });
  return birthdates;
}
