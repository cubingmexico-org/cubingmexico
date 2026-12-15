import { NextRequest, NextResponse } from "next/server";
import { getSessionCookie } from "better-auth/cookies";

export async function proxy(request: NextRequest) {
  const sessionCookie = getSessionCookie(request);

  if (!sessionCookie) {
    // Server actions need an RSC response, not an HTML redirect to /sign-in
    // (redirect → 200 HTML → "An unexpected response was received from the server").
    // Let the action return { ok: false } via requireSessionUser instead.
    if (request.headers.has("Next-Action")) {
      return NextResponse.next();
    }
    return NextResponse.redirect(new URL("/sign-in", request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/badges/:path*",
    "/certificates/:path*",
    "/desk/:path*",
    "/groups/:path*",
    "/competitor",
    "/competitor/:path*",
    "/",
  ],
};
