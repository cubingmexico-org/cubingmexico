export type ShareHighlightTone = "default" | "gold" | "silver" | "bronze";

export type ShareHighlight = {
  id: string;
  label: string;
  value: string;
  detail?: string;
  tone?: ShareHighlightTone;
};

export { SHARE_CARD_SIZE } from "@workspace/shared/share-themes";

/** Overview story card: dense 2-col grid (keep ≤10 so type stays readable). */
export const MAX_OVERVIEW_HIGHLIGHTS = 10;

export function formatInt(n: number): string {
  return n.toLocaleString("es-MX");
}
