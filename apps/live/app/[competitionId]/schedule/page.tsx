import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { buildLiveSchedulePayload } from "@/lib/build-schedule-payload";
import { fetchLiveCompetitionMeta } from "@/lib/wca";
import { isRateLimitError } from "@/lib/wca-errors";
import { LiveRateLimited } from "../_components/live-rate-limited";
import { usesClassicWcaLive } from "@workspace/shared/live-urls";
import { LiveScheduleView } from "./_components/live-schedule-view";

type Props = {
  params: Promise<{ competitionId: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { competitionId } = await params;
  try {
    const meta = await fetchLiveCompetitionMeta(competitionId);
    return {
      title: meta
        ? `Programa · ${meta.name} | Cubing México`
        : "Programa | Cubing México",
      robots: { index: false, follow: false },
    };
  } catch {
    return {
      title: "Programa | Cubing México",
      robots: { index: false, follow: false },
    };
  }
}

export default async function LiveSchedulePage({ params }: Props) {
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

  const payload = await buildLiveSchedulePayload(competitionId, meta);

  return (
    <LiveScheduleView
      competitionId={competitionId}
      activities={payload.activities}
    />
  );
}
