"use client";

import { createContext, useContext, type ReactNode } from "react";

const LivePollingContext = createContext(true);

/** Turns off every `useVisiblePoll` below it (used for finished competitions). */
export function LivePollingProvider({
  enabled,
  children,
}: {
  enabled: boolean;
  children: ReactNode;
}) {
  return (
    <LivePollingContext.Provider value={enabled}>
      {children}
    </LivePollingContext.Provider>
  );
}

export function useLivePollingEnabled(): boolean {
  return useContext(LivePollingContext);
}
