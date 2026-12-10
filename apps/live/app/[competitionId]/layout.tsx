import type { ReactNode } from "react";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { fetchLiveCompetitionMeta } from "@/lib/wca";
import {
  officialLiveUrl,
  usesClassicWcaLive,
} from "@workspace/shared/live-urls";
import { WcaLiveUnsupported } from "../_components/wca-live-unsupported";
import { LiveCompetitionHeader } from "./_components/live-competition-header";

type Props = {
  children: ReactNode;
  params: Promise<{ competitionId: string }>;
};

export default async function LiveCompetitionLayout({
  children,
  params,
}: Props) {
  await connection();
  const { competitionId } = await params;

  let meta;
  try {
    meta = await fetchLiveCompetitionMeta(competitionId);
  } catch {
    notFound();
  }

  if (!meta) {
    notFound();
  }

  const officialUrl = officialLiveUrl(competitionId, meta.scoretakingSoftware);

  if (usesClassicWcaLive(meta.scoretakingSoftware)) {
    return (
      <main className="grow container mx-auto px-4 py-8">
        <WcaLiveUnsupported competition={meta} officialLiveUrl={officialUrl} />
      </main>
    );
  }

  return (
    <main className="grow container mx-auto px-4 py-8 space-y-6">
      <LiveCompetitionHeader competition={meta} officialLiveUrl={officialUrl} />
      {children}
    </main>
  );
}
