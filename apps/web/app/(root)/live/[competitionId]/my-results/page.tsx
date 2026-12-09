import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { buildLivePersonResultsPayload } from "@/lib/live/build-person-results-payload";
import { fetchLiveCompetitionMeta } from "@/lib/live/wca";
import { usesClassicWcaLive } from "@/lib/live/urls";
import { LiveMyResultsView } from "./_components/live-my-results-view";

type Props = {
  params: Promise<{ competitionId: string }>;
  searchParams: Promise<{ wcaId?: string; registrantId?: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { competitionId } = await params;
  try {
    const meta = await fetchLiveCompetitionMeta(competitionId);
    return {
      title: meta
        ? `Mis resultados · ${meta.name} | Cubing México`
        : "Mis resultados | Cubing México",
      robots: { index: false, follow: false },
    };
  } catch {
    return {
      title: "Mis resultados | Cubing México",
      robots: { index: false, follow: false },
    };
  }
}

export default async function LiveMyResultsPage({
  params,
  searchParams,
}: Props) {
  await connection();
  const { competitionId } = await params;
  const query = await searchParams;

  let meta;
  try {
    meta = await fetchLiveCompetitionMeta(competitionId);
  } catch {
    notFound();
  }

  if (!meta) {
    notFound();
  }

  if (usesClassicWcaLive(meta.scoretakingSoftware)) {
    return null;
  }

  const registrantRaw = query.registrantId;
  const registrantId =
    registrantRaw != null && registrantRaw !== ""
      ? Number(registrantRaw)
      : null;

  const payload = await buildLivePersonResultsPayload(competitionId, meta, {
    wcaId: query.wcaId ?? null,
    registrantId:
      registrantId != null && Number.isFinite(registrantId) && registrantId > 0
        ? registrantId
        : null,
  });

  return (
    <Suspense fallback={<p className="text-muted-foreground">Cargando…</p>}>
      <LiveMyResultsView competitionId={competitionId} initial={payload} />
    </Suspense>
  );
}
