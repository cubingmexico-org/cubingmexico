import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { buildLiveRecordsPayload } from "@/lib/build-records-payload";
import { fetchLiveCompetitionMeta } from "@/lib/wca";
import { isRateLimitError } from "@/lib/wca-errors";
import { LiveRateLimited } from "../_components/live-rate-limited";
import { usesClassicWcaLive } from "@workspace/shared/live-urls";
import { LiveRecordsView } from "./_components/live-records-view";

type Props = {
  params: Promise<{ competitionId: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { competitionId } = await params;
  try {
    const meta = await fetchLiveCompetitionMeta(competitionId);
    return {
      title: meta
        ? `Récords · ${meta.name} | Cubing México`
        : "Récords | Cubing México",
      robots: { index: false, follow: false },
    };
  } catch {
    return {
      title: "Récords | Cubing México",
      robots: { index: false, follow: false },
    };
  }
}

export default async function LiveRecordsPage({ params }: Props) {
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

  const payload = await buildLiveRecordsPayload(competitionId, meta);

  return <LiveRecordsView competitionId={competitionId} initial={payload} />;
}
