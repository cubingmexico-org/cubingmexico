import type { ReactNode } from "react";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { fetchLiveCompetitionMeta } from "@/lib/wca";
import { isRateLimitError } from "@/lib/wca-errors";
import { LiveRateLimited } from "./_components/live-rate-limited";
import { getLiveCompetitionLogo } from "@workspace/shared/live-queries";
import {
  officialLiveUrl,
  usesClassicWcaLive,
} from "@workspace/shared/live-urls";
import { isCompetitionFinished } from "@workspace/shared/competition-status";
import { LivePollingProvider } from "../_components/live-polling-context";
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
  let logo: string | null = null;
  try {
    [meta, logo] = await Promise.all([
      fetchLiveCompetitionMeta(competitionId),
      getLiveCompetitionLogo(competitionId).catch(() => null),
    ]);
  } catch (error) {
    if (isRateLimitError(error)) {
      return (
        <main className="grow container mx-auto px-4 py-8">
          <LiveRateLimited />
        </main>
      );
    }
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
      <LiveCompetitionHeader
        competition={meta}
        logo={logo}
        officialLiveUrl={officialUrl}
      />
      <LivePollingProvider enabled={!isCompetitionFinished(meta.endDate)}>
        {children}
      </LivePollingProvider>
    </main>
  );
}
