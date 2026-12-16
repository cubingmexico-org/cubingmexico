import { sentryCspReportUri } from "@workspace/next-config/security-headers";
import {
  blockedUriFromCspReport,
  isGoogleTranslateCspUri,
} from "@/lib/csp-report";

export async function POST(request: Request): Promise<Response> {
  let raw: string;
  try {
    raw = await request.text();
  } catch {
    return new Response(null, { status: 204 });
  }

  let body: unknown = null;
  if (raw) {
    try {
      body = JSON.parse(raw);
    } catch {
      return new Response(null, { status: 204 });
    }
  }

  if (isGoogleTranslateCspUri(blockedUriFromCspReport(body))) {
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
}
