import { headers } from "next/headers";
import { auth } from "@workspace/auth";
import { wcaFetch, wcaUrl } from "@workspace/wca";

// The WCA validates and saves the whole WCIF, which takes a while for large competitions.
const WCIF_WRITE_TIMEOUT_MS = 30_000;

export const WCA_TOKEN_ERROR =
  "No se pudo obtener el token de WCA. Cierra sesión y vuelve a entrar con permisos de manage_competitions.";

export function wcifLatestUrl(competitionId: string): string {
  return wcaUrl(`/api/v0/competitions/${competitionId}/wcif/latest`);
}

export function wcifCheckUrl(): string {
  return wcaUrl("/api/v0/competitions/wcif/check");
}

export function wcifPatchUrl(competitionId: string): string {
  return wcaUrl(`/api/v0/competitions/${competitionId}/wcif`);
}

/** The signed-in user's WCA access token (needs the `manage_competitions` scope). */
export async function requireWcaAccessToken(): Promise<string> {
  const tokenData = await auth.api.getAccessToken({
    body: { useAccountCookie: true },
    headers: await headers(),
  });

  const token = tokenData?.accessToken;
  if (!token) throw new Error(WCA_TOKEN_ERROR);
  return token;
}

/** Latest WCIF as the signed-in user sees it (includes private fields). */
export async function getAuthorizedWcif<T = unknown>(
  competitionId: string,
  token: string,
): Promise<T> {
  const res = await wcaFetch(wcifLatestUrl(competitionId), {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
  });

  if (res.status === 401 || res.status === 403) {
    throw new Error(
      "No tienes permisos en la WCA para editar esta competencia. Debes ser organizador o delegado en la WCA.",
    );
  }
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(
      `No se pudo cargar el WCIF autorizado (${res.status})${body ? `: ${body.slice(0, 200)}` : ""}`,
    );
  }

  return (await res.json()) as T;
}

export type WcifCheckResult =
  | { ok: true }
  | { ok: false; error: string; details?: unknown };

export type WcifPatchResult =
  | { ok: true; data?: unknown }
  | { ok: false; error: string; details?: unknown };

function errorFromBody(
  text: string,
  fallback: string,
): { error: string; details?: unknown } {
  if (!text) return { error: fallback };
  try {
    const details = JSON.parse(text) as unknown;
    if (details && typeof details === "object") {
      const obj = details as Record<string, unknown>;
      if (typeof obj.error === "string") return { error: obj.error, details };
      if (typeof obj.status === "string") return { error: obj.status, details };
      return { error: JSON.stringify(details).slice(0, 500), details };
    }
    return { error: text.slice(0, 500), details };
  } catch {
    return { error: text.slice(0, 500) };
  }
}

/** Validates a WCIF payload against the WCA without saving it. */
export async function checkWcif(
  token: string,
  payload: unknown,
): Promise<WcifCheckResult> {
  const res = await wcaFetch(wcifCheckUrl(), {
    method: "PUT",
    timeoutMs: WCIF_WRITE_TIMEOUT_MS,
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
    cache: "no-store",
  });

  if (res.ok || res.status === 204) {
    return { ok: true };
  }

  const text = await res.text().catch(() => "");
  return {
    ok: false,
    ...errorFromBody(text, `Validación WCIF falló (${res.status})`),
  };
}

export async function patchWcif(
  competitionId: string,
  token: string,
  payload: unknown,
): Promise<WcifPatchResult> {
  const res = await wcaFetch(wcifPatchUrl(competitionId), {
    method: "PATCH",
    timeoutMs: WCIF_WRITE_TIMEOUT_MS,
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
    cache: "no-store",
  });

  let body: unknown;
  try {
    body = await res.json();
  } catch {
    body = undefined;
  }

  if (!res.ok) {
    let error = `No se pudo guardar el WCIF (${res.status})`;
    if (body && typeof body === "object") {
      const obj = body as Record<string, unknown>;
      if (typeof obj.error === "string") error = obj.error;
      else if (typeof obj.status === "string") error = obj.status;
    }
    return { ok: false, error, details: body };
  }

  if (body && typeof body === "object") {
    const obj = body as Record<string, unknown>;
    if (typeof obj.error === "string" && obj.error) {
      return { ok: false, error: obj.error, details: body };
    }
  }

  return { ok: true, data: body };
}
