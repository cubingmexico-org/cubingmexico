"use client";

import { SummaryShareButton } from "../../../_components/summary-share-button";
import {
  sectionShareFilename,
  type SectionSharePayload,
  type SectionSharePerson,
} from "../_lib/section-share";
import { SectionShareCard } from "./section-share-card";

type Props = {
  person: SectionSharePerson;
  payload: SectionSharePayload;
};

export function SectionShareButton({ person, payload }: Props) {
  const summaryUrl = `https://www.cubingmexico.net/summary/${person.year}/${person.wcaId}`;

  return (
    <SummaryShareButton
      filename={sectionShareFilename(person, payload.kind)}
      shareUrl={summaryUrl}
      shareText={`${person.name} — ${person.year} en Cubing México\n\n${summaryUrl}`}
      shareTitle={`${person.name} · ${person.year}`}
      renderCard={(ref) => (
        <SectionShareCard ref={ref} person={person} payload={payload} />
      )}
    />
  );
}
