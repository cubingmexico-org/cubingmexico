import process from "node:process";
import { withSentryConfig } from "@sentry/nextjs/config";
import { securityHeaders } from "@workspace/next-config/security-headers";

/** @type {import('next').NextConfig} */
const nextConfig = {
  transpilePackages: ["@workspace/ui", "@workspace/db", "@workspace/shared"],
  cacheComponents: true,
  // Same Vercel free-tier prefetch constraints as apps/web.
  partialPrefetching: false,

  async headers() {
    return [
      {
        source: "/:path*",
        headers: securityHeaders({
          dev: process.env.NODE_ENV === "development",
          enforce: true,
          sentryDsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
          environment: process.env.NEXT_PUBLIC_VERCEL_ENV,
        }),
      },
    ];
  },

  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "avatars.worldcubeassociation.org",
        port: "",
        pathname: "/**",
        search: "",
      },
      {
        protocol: "https",
        hostname: "assets.worldcubeassociation.org",
        port: "",
        pathname: "/**",
        search: "",
      },
      {
        protocol: "https",
        hostname: "storage.googleapis.com",
        port: "",
        pathname: "/**",
        search: "",
      },
      {
        protocol: "https",
        hostname: "gf7z9ppeqt.ufs.sh",
        port: "",
        pathname: "/**",
        search: "",
      },
    ],
    unoptimized: true,
  },
  experimental: {
    authInterrupts: true,
  },
};

// Source maps upload only when SENTRY_AUTH_TOKEN (plus SENTRY_ORG and SENTRY_PROJECT) is set.
export default withSentryConfig(nextConfig, {
  silent: !process.env.CI,
  telemetry: false,
  widenClientFileUpload: true,
});
