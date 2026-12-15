/** Private-use codepoints from `@cubing/icons` for official WCA events. */
export const SHARE_EVENT_ICON_CHARS: Record<string, string> = {
  "222": "\uEA01",
  "333": "\uEA02",
  "333bf": "\uEA03",
  "333fm": "\uEA04",
  "333ft": "\uEA05",
  "333mbf": "\uEA06",
  "333mbo": "\uEA07",
  "333oh": "\uEA08",
  "444": "\uEA09",
  "444bf": "\uEA0A",
  "555": "\uEA0B",
  "555bf": "\uEA0C",
  "666": "\uEA0D",
  "777": "\uEA0E",
  clock: "\uEA0F",
  magic: "\uEA10",
  minx: "\uEA11",
  mmagic: "\uEA12",
  pyram: "\uEA13",
  skewb: "\uEA14",
  sq1: "\uEA15",
  fto: "\uEA2E",
};

const iconCache = new Map<string, string>();

/**
 * Rasterize a cubing-icons glyph to a PNG data URL so html-to-image can embed it.
 * Icon fonts / ::before content do not survive capture reliably.
 */
export async function shareEventIconDataUrl(
  eventId: string,
  size = 48,
  color = "#1a0508",
): Promise<string | null> {
  if (typeof document === "undefined") return null;
  const char = SHARE_EVENT_ICON_CHARS[eventId];
  if (!char) return null;

  const cacheKey = `${eventId}:${size}:${color}`;
  const cached = iconCache.get(cacheKey);
  if (cached) return cached;

  try {
    await document.fonts.load(`${size}px "cubing-icons"`);
  } catch {
    // Fall through; fillText may still work if the face is already loaded.
  }

  const dpr = 2;
  const canvas = document.createElement("canvas");
  canvas.width = size * dpr;
  canvas.height = size * dpr;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  ctx.scale(dpr, dpr);
  ctx.clearRect(0, 0, size, size);
  ctx.fillStyle = color;
  ctx.font = `${size}px "cubing-icons"`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  // Cubing icons sit slightly high with default metrics; nudge for optical center.
  ctx.fillText(char, size / 2, size / 2 + size * 0.04);

  const dataUrl = canvas.toDataURL("image/png");
  iconCache.set(cacheKey, dataUrl);
  return dataUrl;
}
