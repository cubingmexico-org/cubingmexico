import type { WCIF } from "@/types/wcif";
import { getAuthorizedWcif as getAuthorizedWcifShared } from "@workspace/shared/wca-wcif";

export {
  checkWcif,
  patchWcif,
  requireWcaAccessToken,
  WCA_TOKEN_ERROR,
  type WcifCheckResult,
  type WcifPatchResult,
} from "@workspace/shared/wca-wcif";

export function getAuthorizedWcif(
  competitionId: string,
  token: string,
): Promise<WCIF> {
  return getAuthorizedWcifShared<WCIF>(competitionId, token);
}
