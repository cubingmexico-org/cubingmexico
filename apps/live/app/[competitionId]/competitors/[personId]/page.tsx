import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { getPublicWcif } from "@/lib/public-wcif";
import { buildLivePersonAssignmentsForFilter } from "@/lib/assignments";
import { buildLivePersonResultsPayload } from "@/lib/build-person-results-payload";
import { parseCompetitorPersonId } from "@/lib/competitor-person-id";
import { fetchLiveCompetitionMeta } from "@/lib/wca";
import { isRateLimitError } from "@/lib/wca-errors";
import { LiveRateLimited } from "../../_components/live-rate-limited";
import { usesClassicWcaLive } from "@workspace/shared/live-urls";
import { LiveCompetitorPersonLoading } from "../_components/live-competitor-person-loading";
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

  const [payload, wcif] = await Promise.all([
    buildLivePersonResultsPayload(competitionId, meta, {
      wcaId: filter.wcaId,
      registrantId: filter.registrantId,
    }),
    getPublicWcif(competitionId).catch(() => null),
  ]);

  const selectedExists = payload.persons.some((person) => {
    if (filter.wcaId) return person.wcaId === filter.wcaId;
    return person.registrantId === filter.registrantId;
  });
  if (!selectedExists) {
    notFound();
  }

  const assignments = buildLivePersonAssignmentsForFilter(wcif, filter);

  return (
    <Suspense fallback={<LiveCompetitorPersonLoading />}>
      <LiveCompetitorsView
        competitionId={competitionId}
        initial={payload}
        personId={personId}
        assignments={assignments}
      />
    </Suspense>
  );
}
