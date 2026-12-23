import {
  createShareImageHandler,
  WCA_IMAGE_HOSTS,
} from "@workspace/shared/share-image-route";

export const GET = createShareImageHandler({
  isAllowedHost: (host) => WCA_IMAGE_HOSTS.has(host),
});
