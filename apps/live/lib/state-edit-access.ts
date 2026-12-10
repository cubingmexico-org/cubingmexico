import "server-only";

import { getSessionUserId, isSuperadmin } from "@workspace/shared/session";
import { hasStateEditorRole } from "./state-edit-roles";

/**
 * Superadmins and the competition's organizers/delegates may set the state of
 * competitors who do not have one yet.
 */
export async function canEditCompetitorStates(wcif: unknown): Promise<{
  allowed: boolean;
  userId: string | null;
}> {
  const userId = await getSessionUserId();
  if (!userId) return { allowed: false, userId: null };
  return {
    allowed: isSuperadmin(userId) || hasStateEditorRole(wcif, userId),
    userId,
  };
}
