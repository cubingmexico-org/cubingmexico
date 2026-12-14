import { getSessionUserId } from "@/lib/team-auth";
import {
  getDefaultSummaryYear,
  getEditableGoalYear,
  shouldShowSummaryGoalsBanner,
} from "@/app/(root)/summary/_lib/summary-year";
import { isAnnualSummaryPubliclyUnlocked } from "@/app/(root)/summary/_lib/summary-year-complete";
import { SummaryGoalsBanner } from "./summary-goals-banner";

/** Promo while summaries are out and goals remain enterable. */
export async function SummaryGoalsBannerSection() {
  // Session before `new Date()` for Next.js prerender — see next-prerender-current-time.
  const wcaId = await getSessionUserId();
  const now = new Date();
  const publiclyUnlocked = await isAnnualSummaryPubliclyUnlocked(now);
  if (!shouldShowSummaryGoalsBanner(now, publiclyUnlocked)) {
    return null;
  }

  const goalYear = getEditableGoalYear(now, false, publiclyUnlocked);
  if (goalYear === null) return null;

  const summaryYear = getDefaultSummaryYear(now, publiclyUnlocked);

  return (
    <SummaryGoalsBanner
      summaryYear={summaryYear}
      goalYear={goalYear}
      summaryHref={wcaId ? `/summary/${summaryYear}/${wcaId}` : null}
      signedIn={Boolean(wcaId)}
    />
  );
}
