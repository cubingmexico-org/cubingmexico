/** Same-origin URL so html-to-image can embed remote avatars without CORS. */
export function toShareImageSrc(url: string | null | undefined): string | null {
  if (!url) return null;
  if (url.startsWith("data:") || url.startsWith("blob:")) return url;
  if (url.startsWith("/api/share-image?")) return url;
  // Already same-origin relative path (e.g. uploaded team assets served locally).
  if (url.startsWith("/") && !url.startsWith("//")) return url;

  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return null;
    }
  } catch {
    return null;
  }

  return `/api/share-image?url=${encodeURIComponent(url)}`;
}
