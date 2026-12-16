import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { buildLiveRoundsPayload } from "@/lib/build-rounds-payload";
import { fetchLiveCompetitionMeta } from "@/lib/wca";
import { isRateLimitError } from "@/lib/wca-errors";
import { LiveRateLimited } from "./_components/live-rate-limited";
import { usesClassicWcaLive } from "@workspace/shared/live-urls";
import { LiveCompetitionView } from "./_components/live-competition-view";

type Props = {
  params: Promise<{ competitionId: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { competitionId } = await params;
  try {
    const meta = await fetchLiveCompetitionMeta(competitionId);
    return {
      title: meta
        ? `${meta.name} · En vivo | Cubing México`
        : "Competencia no encontrada | Cubing México",
      description: meta
        ? `Resultados en vivo de ${meta.name}`
        : "La competencia no existe o no se encontró.",
      robots: { index: false, follow: false },
    };
  } catch {
    return {
      title: "En vivo | Cubing México",
      robots: { index: false, follow: false },
    };
  }
}

export default async function LiveCompetitionPage({ params }: Props) {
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

  // Classic WCA Live is gated in the layout; skip heavy payload work.
  if (usesClassicWcaLive(meta.scoretakingSoftware)) {
    return null;
  }

  let payload;
  try {
    payload = await buildLiveRoundsPayload(competitionId, meta);
  } catch (error) {
    if (isRateLimitError(error)) return <LiveRateLimited />;
    notFound();
  }

  return (
    <LiveCompetitionView competitionId={competitionId} initial={payload} />
  );
}
