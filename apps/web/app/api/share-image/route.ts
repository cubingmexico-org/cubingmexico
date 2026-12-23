import {
  createShareImageHandler,
  WCA_IMAGE_HOSTS,
} from "@workspace/shared/share-image-route";

export const GET = createShareImageHandler({
  isAllowedHost: (host) =>
    WCA_IMAGE_HOSTS.has(host) ||
    // Team / community uploads: UploadThing, Vercel Blob, or our domains.
    host.endsWith(".ufs.sh") ||
    host === "utfs.io" ||
    host.endsWith(".public.blob.vercel-storage.com") ||
    host === "www.cubingmexico.net" ||
    host === "cubingmexico.net",
});
