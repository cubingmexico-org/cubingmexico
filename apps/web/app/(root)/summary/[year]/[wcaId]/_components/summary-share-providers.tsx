"use client";

import type { ReactNode } from "react";
import type { SectionSharePerson } from "../_lib/section-share";
import { SharePersonProvider } from "./share-person-context";

export function SummaryShareProviders({
  person,
  children,
}: {
  person: SectionSharePerson;
  children: ReactNode;
}) {
  return <SharePersonProvider person={person}>{children}</SharePersonProvider>;
}
