import "server-only";

import { loadPublicWcif } from "@workspace/shared/public-wcif";
import { liveWcaFetch } from "@/lib/wca";

export async function getPublicWcif(
  competitionId: string,
): Promise<unknown | null> {
  "use cache";
  return loadPublicWcif(competitionId, (path) => liveWcaFetch(path));
}
