"use client";

import { groupKindLabel, groupSummaryHref } from "@/lib/groups";
import { SummaryShareButton as SharedSummaryShareButton } from "../../../../_components/summary-share-button";
import type { GroupShareCardData } from "../_lib/share-highlights";
import { CommunitySummaryShareCard } from "./community-summary-share-card";

type Props = {
  data: GroupShareCardData;
};

export function CommunitySummaryShareButton({ data }: Props) {
  const path = groupSummaryHref(data.kind, data.year, data.groupId);
  const summaryUrl = `https://www.cubingmexico.net${path}`;
  const kindLabel = groupKindLabel(data.kind).toLowerCase();

  if (data.highlights.length === 0) return null;

  return (
    <SharedSummaryShareButton
      filename={`resumen-${data.kind}-${data.year}-${data.groupId}.png`}
      shareUrl={summaryUrl}
      shareText={`Resumen anual ${data.year} de ${data.name} (${kindLabel}) en Cubing México\n\n${summaryUrl}`}
      shareTitle={`Resumen ${data.year} — ${data.name}`}
      renderCard={(ref) => <CommunitySummaryShareCard ref={ref} data={data} />}
    />
  );
}
