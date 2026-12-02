export type ShareHighlightTone = "default" | "gold" | "silver" | "bronze";

export type ShareHighlight = {
  id: string;
  label: string;
  value: string;
  detail?: string;
  tone?: ShareHighlightTone;
};

/** Instagram / WhatsApp story portrait size for html-to-image capture. */
export const SHARE_CARD_SIZE = {
  width: 1080,
  height: 1920,
} as const;

/** @deprecated Use SHARE_CARD_SIZE.width */
export const CARD_WIDTH = SHARE_CARD_SIZE.width;
/** @deprecated Use SHARE_CARD_SIZE.height */
export const CARD_HEIGHT = SHARE_CARD_SIZE.height;

/** Overview story card: dense 2-col grid (keep ≤10 so type stays readable). */
export const MAX_OVERVIEW_HIGHLIGHTS = 10;

export function formatInt(n: number): string {
  return n.toLocaleString("es-MX");
}
