import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { buildLiveStatsPayload } from "@/lib/build-stats-payload";
import { fetchLiveCompetitionMeta } from "@/lib/wca";
import { isRateLimitError } from "@/lib/wca-errors";
import { LiveRateLimited } from "../_components/live-rate-limited";
import { usesClassicWcaLive } from "@workspace/shared/live-urls";
import { LiveStatsView } from "./_components/live-stats-view";

type Props = {
  params: Promise<{ competitionId: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { competitionId } = await params;
  try {
    const meta = await fetchLiveCompetitionMeta(competitionId);
    return {
      title: meta
        ? `Estadísticas · ${meta.name} | Cubing México`
        : "Estadísticas | Cubing México",
      robots: { index: false, follow: false },
    };
  } catch {
    return {
      title: "Estadísticas | Cubing México",
      robots: { index: false, follow: false },
    };
  }
}

export default async function LiveStatsPage({ params }: Props) {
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

  const payload = await buildLiveStatsPayload(competitionId, meta);

  return <LiveStatsView competitionId={competitionId} initial={payload} />;
}
