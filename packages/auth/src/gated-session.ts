"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { authClient } from "./client";
import { hasSessionHint } from "./session-hint";

type SessionData = NonNullable<
  ReturnType<typeof authClient.useSession>["data"]
>;

function subscribeToSessionSignal(onChange: () => void) {
  return authClient.$store.atoms.$sessionSignal?.listen(onChange) ?? (() => {});
}

/** `null` until hydrated, then whether the sign-in hint cookie is present. */
export function useSessionHint(): boolean | null {
  return useSyncExternalStore(
    subscribeToSessionSignal,
    () => hasSessionHint(document.cookie),
    () => null,
  );
}

/**
 * Like `authClient.useSession()`, but skips `/api/auth/get-session` entirely
 * when the hint cookie is absent, so anonymous page views never invoke a function.
 */
export function useGatedSession(): {
  data: SessionData | null;
  isPending: boolean;
} {
  const hint = useSessionHint();
  const [state, setState] = useState<{
    data: SessionData | null;
    isPending: boolean;
  }>({ data: null, isPending: true });

  useEffect(() => {
    if (hint === null) return;
    if (!hint) {
      setState({ data: null, isPending: false });
      return;
    }

    let cancelled = false;
    void authClient
      .getSession()
      .then(({ data }) => data ?? null)
      .catch(() => null)
      .then((data) => {
        if (!cancelled) setState({ data, isPending: false });
      });

    return () => {
      cancelled = true;
    };
  }, [hint]);

  return state;
}
