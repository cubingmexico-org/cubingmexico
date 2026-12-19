// Plain ESM with JSDoc types, like security-headers.mjs.
/* global fetch, Response -- Web APIs of the Next.js route runtime */
import process from "node:process";
import { URL } from "node:url";
import { sentryCspReportUri } from "./security-headers.mjs";

/**
 * Google Translate injects requests the CSP blocks; those reports are noise.
 *
 * @param {string | undefined | null} uri
 * @returns {boolean}
 */
export function isGoogleTranslateCspUri(uri) {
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

/**
 * The violation fields of one report: the legacy `csp-report` wrapper, a
 * Reporting API entry's `body`, or the report itself.
 *
 * @param {unknown} report
 * @returns {Record<string, unknown> | null}
 */
function reportPayload(report) {
  if (!report || typeof report !== "object") return null;
  const record = /** @type {Record<string, unknown>} */ (report);
  const nested = record["csp-report"] ?? record["body"];
  return nested && typeof nested === "object"
    ? /** @type {Record<string, unknown>} */ (nested)
    : record;
}

/**
 * @param {unknown} body
 * @returns {Record<string, unknown>[]}
 */
function reportPayloads(body) {
  const reports = Array.isArray(body) ? body : [body];
  return reports.map(reportPayload).filter(
    /** @returns {payload is Record<string, unknown>} */
    (payload) => payload !== null,
  );
}

/**
 * @param {Record<string, unknown>} payload
 * @param {string[]} keys
 * @returns {string | null}
 */
function firstString(payload, keys) {
  for (const key of keys) {
    const value = payload[key];
    if (typeof value === "string") return value;
  }
  return null;
}

/**
 * @param {unknown} body
 * @returns {string | null}
 */
export function blockedUriFromCspReport(body) {
  for (const payload of reportPayloads(body)) {
    const blocked = firstString(payload, [
      "blocked-uri",
      "blockedURL",
      "blocked-url",
    ]);
    if (blocked) return blocked;
  }
  return null;
}

/**
 * @param {unknown} body
 * @returns {string | null}
 */
export function effectiveDirectiveFromCspReport(body) {
  for (const payload of reportPayloads(body)) {
    const directive = firstString(payload, [
      "effective-directive",
      "effectiveDirective",
      "violated-directive",
    ]);
    if (directive) return directive.trim().split(/\s+/)[0] ?? null;
  }
  return null;
}

/**
 * Reports not worth sending to Sentry: Google Translate injections, and
 * `frame-ancestors 'none'` doing its job when another site embeds ours.
 *
 * @param {unknown} body
 * @returns {boolean}
 */
export function isIgnoredCspReport(body) {
  return (
    isGoogleTranslateCspUri(blockedUriFromCspReport(body)) ||
    effectiveDirectiveFromCspReport(body) === "frame-ancestors"
  );
}

/**
 * Route handler that forwards CSP reports to Sentry, minus ignored ones.
 *
 * @returns {(request: Request) => Promise<Response>}
 */
export function createCspReportHandler() {
  return async function POST(request) {
    let raw;
    try {
      raw = await request.text();
    } catch {
      return new Response(null, { status: 204 });
    }

    /** @type {unknown} */
    let body = null;
    if (raw) {
      try {
        body = JSON.parse(raw);
      } catch {
        return new Response(null, { status: 204 });
      }
    }

    if (isIgnoredCspReport(body)) {
      return new Response(null, { status: 204 });
    }

    const reportUri = sentryCspReportUri(
      process.env.NEXT_PUBLIC_SENTRY_DSN,
      process.env.NEXT_PUBLIC_VERCEL_ENV,
    );
    if (reportUri && raw) {
      await fetch(reportUri, {
        method: "POST",
        headers: {
          "Content-Type":
            request.headers.get("content-type") ?? "application/csp-report",
        },
        body: raw,
      }).catch(() => undefined);
    }

    return new Response(null, { status: 204 });
  };
}
