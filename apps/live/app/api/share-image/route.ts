import { NextResponse, type NextRequest } from "next/server";
import { prepareShareImageBuffer } from "@workspace/shared/share-image-proxy";

/**
 * Allowed image hosts mapped to a fixed origin. The upstream request is built
 * from the constant origin plus the requested path, never from the raw URL.
 */
const ALLOWED_ORIGINS: Record<string, string> = {
  "avatars.worldcubeassociation.org":
    "https://avatars.worldcubeassociation.org",
  "www.worldcubeassociation.org": "https://www.worldcubeassociation.org",
  "worldcubeassociation.org": "https://worldcubeassociation.org",
  "flagcdn.com": "https://flagcdn.com",
};

function resolveUpstream(raw: string): string | null {
  try {
    const url = new URL(raw);
    if (url.protocol !== "https:" || url.username || url.password) return null;
    const origin = Object.hasOwn(ALLOWED_ORIGINS, url.hostname)
      ? ALLOWED_ORIGINS[url.hostname]
      : undefined;
    if (!origin) return null;
    return `${origin}${url.pathname}${url.search}`;
  } catch {
    return null;
  }
}

/**
 * Same-origin image proxy for html-to-image share cards.
 * WCA avatar hosts do not send usable CORS headers for canvas capture.
 */
export async function GET(request: NextRequest) {
  const raw = request.nextUrl.searchParams.get("url");
  if (!raw) {
    return NextResponse.json({ error: "Missing url" }, { status: 400 });
  }

  const upstreamUrl = resolveUpstream(raw);
  if (!upstreamUrl) {
    return NextResponse.json({ error: "URL not allowed" }, { status: 400 });
  }

  try {
    const upstream = await fetch(upstreamUrl, {
      next: { revalidate: 86_400 },
      signal: AbortSignal.timeout(8_000),
    });
    if (!upstream.ok) {
      return NextResponse.json(
        { error: "Upstream fetch failed" },
        { status: 502 },
      );
    }

    const contentType = upstream.headers.get("content-type") ?? "image/jpeg";
    if (!contentType.startsWith("image/")) {
      return NextResponse.json({ error: "Not an image" }, { status: 400 });
    }

    const buffer = await upstream.arrayBuffer();
    const prepared = await prepareShareImageBuffer(buffer, contentType);
    if (!prepared.ok) {
      return NextResponse.json(
        { error: prepared.error },
        { status: prepared.status },
      );
    }

    return new NextResponse(new Uint8Array(prepared.body), {
      status: 200,
      headers: {
        "Content-Type": prepared.contentType,
        "Cache-Control": "public, max-age=86400, stale-while-revalidate=604800",
      },
    });
  } catch {
    return NextResponse.json({ error: "Fetch failed" }, { status: 502 });
  }
}
