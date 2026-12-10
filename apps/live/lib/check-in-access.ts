import "server-only";

import { canEditCompetitorStates } from "./state-edit-access";

/**
 * Check-in and staff reassignment are limited to the same people who may set
 * competitor states: superadmins and the competition's organizers/delegates.
 */
export async function canManageCheckIn(wcif: unknown): Promise<{
  allowed: boolean;
  userId: string | null;
}> {
  return canEditCompetitorStates(wcif);
}
