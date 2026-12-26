import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { buildLiveCheckInPayload } from "@/lib/build-check-in-payload";
import { fetchLiveCompetitionMeta } from "@/lib/wca";
import { isRateLimitError } from "@/lib/wca-errors";
import { LiveRateLimited } from "../_components/live-rate-limited";
import { usesClassicWcaLive } from "@workspace/shared/live-urls";
import { LiveSorteoView } from "./_components/live-sorteo-view";

type Props = {
  params: Promise<{ competitionId: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { competitionId } = await params;
  try {
    const meta = await fetchLiveCompetitionMeta(competitionId);
    return {
      title: meta
        ? `Sorteo · ${meta.name} | Cubing México`
        : "Sorteo | Cubing México",
      robots: { index: false, follow: false },
    };
  } catch {
    return {
      title: "Sorteo | Cubing México",
      robots: { index: false, follow: false },
    };
  }
}

export default async function LiveSorteoPage({ params }: Props) {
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

  const payload = await buildLiveCheckInPayload(competitionId, meta);
  if (!payload.canManage) {
    notFound();
  }

  return <LiveSorteoView competitionId={competitionId} initial={payload} />;
}
