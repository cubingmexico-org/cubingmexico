import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { buildLivePersonResultsPayload } from "@/lib/build-person-results-payload";
import { fetchLiveCompetitionMeta } from "@/lib/wca";
import { isRateLimitError } from "@/lib/wca-errors";
import { LiveRateLimited } from "../_components/live-rate-limited";
import { usesClassicWcaLive } from "@workspace/shared/live-urls";
import { LiveCompetitorsLoading } from "./_components/live-competitors-loading";
import { LiveCompetitorsView } from "./_components/live-competitors-view";

type Props = {
  params: Promise<{ competitionId: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { competitionId } = await params;
  try {
    const meta = await fetchLiveCompetitionMeta(competitionId);
    return {
      title: meta
        ? `Competidores · ${meta.name} | Cubing México`
        : "Competidores | Cubing México",
      robots: { index: false, follow: false },
    };
  } catch {
    return {
      title: "Competidores | Cubing México",
      robots: { index: false, follow: false },
    };
  }
}

export default async function LiveCompetitorsPage({ params }: Props) {
  await connection();
  const { competitionId } = await params;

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

  const payload = await buildLivePersonResultsPayload(competitionId, meta, {
    wcaId: null,
    registrantId: null,
  });

  return (
    <Suspense fallback={<LiveCompetitorsLoading />}>
      <LiveCompetitorsView competitionId={competitionId} initial={payload} />
    </Suspense>
  );
}
