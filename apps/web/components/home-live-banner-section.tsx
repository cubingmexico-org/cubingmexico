import { getInProgressLiveCompetitions } from "@workspace/shared/live-queries";
import { HomeLiveBanner } from "./home-live-banner";

/** Fetches in-progress live comps; must sit under `<Suspense>` (cached hours). */
export async function HomeLiveBannerSection() {
  const competitions = await getInProgressLiveCompetitions();
  return <HomeLiveBanner competitions={competitions} />;
}
