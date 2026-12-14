import { NextResponse, type NextRequest } from "next/server";

const ALLOWED_HOSTS = new Set([
  "avatars.worldcubeassociation.org",
  "www.worldcubeassociation.org",
  "worldcubeassociation.org",
]);

function isAllowedImageUrl(raw: string): URL | null {
  try {
    const url = new URL(raw);
    if (url.protocol !== "https:") return null;
    const host = url.hostname.toLowerCase();
    if (ALLOWED_HOSTS.has(host)) return url;
    // Team / community uploads: UploadThing, Vercel Blob, or our domains.
    if (
      host.endsWith(".ufs.sh") ||
      host === "utfs.io" ||
      host.endsWith(".public.blob.vercel-storage.com") ||
      host === "www.cubingmexico.net" ||
      host === "cubingmexico.net"
    ) {
      return url;
    }
    return null;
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

  const target = isAllowedImageUrl(raw);
  if (!target) {
    return NextResponse.json({ error: "URL not allowed" }, { status: 400 });
  }

  try {
    const upstream = await fetch(target, {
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
    if (buffer.byteLength === 0 || buffer.byteLength > 2_000_000) {
      return NextResponse.json({ error: "Image too large" }, { status: 400 });
    }

    return new NextResponse(buffer, {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Cache-Control": "public, max-age=86400, stale-while-revalidate=604800",
      },
    });
  } catch {
    return NextResponse.json({ error: "Fetch failed" }, { status: 502 });
  }
}
