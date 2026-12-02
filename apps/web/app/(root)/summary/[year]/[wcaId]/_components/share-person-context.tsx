"use client";

import { createContext, useContext, type ReactNode } from "react";
import type { SectionSharePerson } from "../_lib/section-share";

const SharePersonContext = createContext<SectionSharePerson | null>(null);

export function SharePersonProvider({
  person,
  children,
}: {
  person: SectionSharePerson;
  children: ReactNode;
}) {
  return (
    <SharePersonContext.Provider value={person}>
      {children}
    </SharePersonContext.Provider>
  );
}

export function useOptionalSharePerson(): SectionSharePerson | null {
  return useContext(SharePersonContext);
}
