import { NextResponse, type NextRequest } from "next/server";
import { prepareShareImageBuffer } from "./share-image-proxy";

/**
 * The upstream URL for an allowed `https` image URL, rebuilt from its host,
 * path and query so credentials, ports and fragments never reach `fetch`.
 */
export function resolveShareImageUpstream(
  raw: string,
  isAllowedHost: (host: string) => boolean,
): string | null {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return null;
  }
  if (url.protocol !== "https:" || url.username || url.password || url.port) {
    return null;
  }
  const host = url.hostname.toLowerCase();
  if (!isAllowedHost(host)) return null;
  return `https://${host}${url.pathname}${url.search}`;
}

/**
 * Same-origin image proxy for html-to-image share cards. WCA avatar hosts do
 * not send usable CORS headers for canvas capture.
 */
export function createShareImageHandler(options: {
  isAllowedHost: (host: string) => boolean;
}) {
  return async function GET(request: NextRequest) {
    const raw = request.nextUrl.searchParams.get("url");
    if (!raw) {
      return NextResponse.json({ error: "Missing url" }, { status: 400 });
    }

    const upstreamUrl = resolveShareImageUpstream(raw, options.isAllowedHost);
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
          "Cache-Control":
            "public, max-age=86400, stale-while-revalidate=604800",
        },
      });
    } catch {
      return NextResponse.json({ error: "Fetch failed" }, { status: 502 });
    }
  };
}

export const WCA_IMAGE_HOSTS: ReadonlySet<string> = new Set([
  "avatars.worldcubeassociation.org",
  "www.worldcubeassociation.org",
  "worldcubeassociation.org",
  "flagcdn.com",
]);
