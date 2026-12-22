import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { buildLivePodiumsPayload } from "@/lib/build-podiums-payload";
import { canManageCheckIn } from "@/lib/check-in-access";
import { getPublicWcif } from "@/lib/public-wcif";
import { fetchLiveCompetitionMeta } from "@/lib/wca";
import { isRateLimitError } from "@/lib/wca-errors";
import { LiveRateLimited } from "../_components/live-rate-limited";
import { usesClassicWcaLive } from "@workspace/shared/live-urls";
import { LivePodiumsView } from "./_components/live-podiums-view";

type Props = {
  params: Promise<{ competitionId: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { competitionId } = await params;
  try {
    const meta = await fetchLiveCompetitionMeta(competitionId);
    return {
      title: meta
        ? `Podios · ${meta.name} | Cubing México`
        : "Podios | Cubing México",
      robots: { index: false, follow: false },
    };
  } catch {
    return {
      title: "Podios | Cubing México",
      robots: { index: false, follow: false },
    };
  }
}

export default async function LivePodiumsPage({ params }: Props) {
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

  const payload = await buildLivePodiumsPayload(competitionId, meta);
  const publicWcif = await getPublicWcif(competitionId).catch(() => null);
  const { allowed: canFilterByAge } = await canManageCheckIn(publicWcif);

  return (
    <LivePodiumsView
      competitionId={competitionId}
      initial={payload}
      canFilterByAge={canFilterByAge}
    />
  );
}
