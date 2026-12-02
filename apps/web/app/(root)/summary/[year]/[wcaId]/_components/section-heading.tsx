"use client";

import type { ReactNode } from "react";
import type { SectionSharePayload } from "../_lib/section-share";
import { SectionShareButton } from "./section-share-button";
import { useOptionalSharePerson } from "./share-person-context";

export function SectionHeading({
  title,
  payload,
  action,
}: {
  title: string;
  payload?: SectionSharePayload | null;
  action?: ReactNode;
}) {
  const person = useOptionalSharePerson();

  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h2 className="text-xl font-semibold">{title}</h2>
      <div className="flex flex-wrap items-center gap-2">
        {action}
        {person && payload ? (
          <SectionShareButton person={person} payload={payload} />
        ) : null}
      </div>
    </div>
  );
}
