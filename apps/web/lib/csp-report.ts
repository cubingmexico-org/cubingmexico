/** Google Translate injects requests the CSP blocks; those reports are noise. */
export function isGoogleTranslateCspUri(
  uri: string | undefined | null,
): boolean {
  if (!uri) return false;
  try {
    const url = new URL(uri);
    const host = url.hostname.toLowerCase();
    if (
      host === "translate.google.com" ||
      host.endsWith(".translate.google.com")
    ) {
      return true;
    }
    return host === "www.gstatic.com" && url.pathname.includes("/_/translate");
  } catch {
    return uri.includes("translate.google") || uri.includes("/_/translate");
  }
}

function blockedUriFromOneReport(
  report: Record<string, unknown>,
): string | null {
  const nested = report["csp-report"];
  const payload =
    nested && typeof nested === "object"
      ? (nested as Record<string, unknown>)
      : report;
  const blocked =
    payload["blocked-uri"] ?? payload["blockedURL"] ?? payload["blocked-url"];
  return typeof blocked === "string" ? blocked : null;
}

export function blockedUriFromCspReport(body: unknown): string | null {
  if (!body || typeof body !== "object") return null;
  if (Array.isArray(body)) {
    for (const item of body) {
      if (!item || typeof item !== "object") continue;
      const blocked = blockedUriFromOneReport(item as Record<string, unknown>);
      if (blocked) return blocked;
    }
    return null;
  }
  return blockedUriFromOneReport(body as Record<string, unknown>);
}
