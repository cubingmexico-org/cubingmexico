import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { buildLiveAssignmentsPayload } from "@/lib/build-assignments-payload";
import { fetchLiveCompetitionMeta } from "@/lib/wca";
import { isRateLimitError } from "@/lib/wca-errors";
import { LiveRateLimited } from "../_components/live-rate-limited";
import { usesClassicWcaLive } from "@workspace/shared/live-urls";
import { LiveAssignmentsView } from "./_components/live-assignments-view";

type Props = {
  params: Promise<{ competitionId: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { competitionId } = await params;
  try {
    const meta = await fetchLiveCompetitionMeta(competitionId);
    return {
      title: meta
        ? `Asignaciones · ${meta.name} | Cubing México`
        : "Asignaciones | Cubing México",
      robots: { index: false, follow: false },
    };
  } catch {
    return {
      title: "Asignaciones | Cubing México",
      robots: { index: false, follow: false },
    };
  }
}

export default async function LiveAssignmentsPage({ params }: Props) {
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

  const payload = await buildLiveAssignmentsPayload(competitionId, meta);

  return (
    <LiveAssignmentsView competitionId={competitionId} initial={payload} />
  );
}
