import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { enrichLiveRoundDetails } from "@/lib/enrich";
import { liveRoundLabel } from "@/lib/format";
import {
  officialLiveUrl,
  usesClassicWcaLive,
} from "@workspace/shared/live-urls";
import { fetchLiveCompetitionMeta, fetchLiveRoundDetails } from "@/lib/wca";
import { isRateLimitError } from "@/lib/wca-errors";
import { LiveRateLimited } from "../../_components/live-rate-limited";
import { LiveResultsView } from "./_components/live-results-view";
import { LiveFinalsOdds } from "./_components/live-finals-odds";

type Props = {
  params: Promise<{ competitionId: string; roundId: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { competitionId, roundId } = await params;
  try {
    const meta = await fetchLiveCompetitionMeta(competitionId);
    const label = liveRoundLabel(roundId);
    return {
      title: meta
        ? `${label} · ${meta.name} | Cubing México`
        : `${label} | Cubing México`,
      robots: { index: false, follow: false },
    };
  } catch {
    return {
      title: "En vivo | Cubing México",
      robots: { index: false, follow: false },
    };
  }
}

export default async function LiveRoundPage({ params }: Props) {
  await connection();
  const { competitionId, roundId } = await params;

  let meta;
  try {
    meta = await fetchLiveCompetitionMeta(competitionId);
  } catch (error) {
    if (isRateLimitError(error)) return <LiveRateLimited />;
    notFound();
  }

  if (!meta) {
    notFound();
  }

  if (usesClassicWcaLive(meta.scoretakingSoftware)) {
    return null;
  }

  const officialUrl = officialLiveUrl(competitionId, meta.scoretakingSoftware);

  let round;
  try {
    round = await fetchLiveRoundDetails(competitionId, roundId);
  } catch (error) {
    if (isRateLimitError(error)) return <LiveRateLimited />;
    notFound();
  }

  if (!round) {
    notFound();
  }

  const enriched = await enrichLiveRoundDetails(round, {
    competitionName: meta.name,
    scoretakingSoftware: meta.scoretakingSoftware,
    competitionId,
  });

  const eventId = roundId.split("-")[0] ?? "333";
  const attemptsByRegId = new Map(
    enriched.results.map((r) => [
      r.registration_id,
      r.attempts.map((a) => a.value),
    ]),
  );
  const oddsCompetitors = enriched.competitors
    .filter((c): c is typeof c & { wca_id: string } => Boolean(c.wca_id))
    .map((c) => ({
      wcaId: c.wca_id,
      name: c.name,
      attempts: attemptsByRegId.get(c.id) ?? [],
    }));

  return (
    <>
      <LiveResultsView
        competitionId={competitionId}
        roundId={roundId}
        initial={{
          ...enriched,
          officialLiveUrl: officialUrl,
        }}
      />
      <LiveFinalsOdds
        competitionId={competitionId}
        eventId={eventId}
        competitors={oddsCompetitors}
      />
    </>
  );
}
