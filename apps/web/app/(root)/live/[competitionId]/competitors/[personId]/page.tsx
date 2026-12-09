import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { buildLivePersonResultsPayload } from "@/lib/live/build-person-results-payload";
import { parseCompetitorPersonId } from "@/lib/live/competitor-person-id";
import { fetchLiveCompetitionMeta } from "@/lib/live/wca";
import { usesClassicWcaLive } from "@/lib/live/urls";
import { LiveCompetitorsView } from "../_components/live-competitors-view";

type Props = {
  params: Promise<{ competitionId: string; personId: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { competitionId, personId } = await params;
  const filter = parseCompetitorPersonId(personId);
  try {
    const meta = await fetchLiveCompetitionMeta(competitionId);
    const label =
      filter.wcaId ??
      (filter.registrantId != null
        ? `Registrant ${filter.registrantId}`
        : null);
    return {
      title: meta
        ? label
          ? `${label} · ${meta.name} | Cubing México`
          : `Competidores · ${meta.name} | Cubing México`
        : label
          ? `${label} | Cubing México`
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

export default async function LiveCompetitorPersonPage({ params }: Props) {
  await connection();
  const { competitionId, personId } = await params;
  const filter = parseCompetitorPersonId(personId);

  if (!filter.wcaId && filter.registrantId == null) {
    notFound();
  }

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

  const payload = await buildLivePersonResultsPayload(competitionId, meta, {
    wcaId: filter.wcaId,
    registrantId: filter.registrantId,
  });

  const selectedExists = payload.persons.some((person) => {
    if (filter.wcaId) return person.wcaId === filter.wcaId;
    return person.registrantId === filter.registrantId;
  });
  if (!selectedExists) {
    notFound();
  }

  return (
    <Suspense fallback={<p className="text-muted-foreground">Cargando…</p>}>
      <LiveCompetitorsView
        competitionId={competitionId}
        initial={payload}
        personId={personId}
      />
    </Suspense>
  );
}
