export type ShareThemeTokens = {
  bg: string;
  bgLayers: string;
  ink: string;
  muted: string;
  faint: string;
  accent: string;
  accentSoft: string;
  bar: string;
  watermark: string;
  hatch: string;
  hatchOpacity: number;
  vignette: string;
  valueDefault: string;
  valueGold: string;
  valueSilver: string;
  valueBronze: string;
};

/** Instagram / WhatsApp story portrait size for html-to-image capture. */
export const SHARE_CARD_SIZE = {
  width: 1080,
  height: 1920,
} as const;

/** Single share visual: Medallas (warm paper + gold/silver/bronze hierarchy). */
export const SHARE_THEME: ShareThemeTokens = {
  bg: "#f7f1e8",
  bgLayers:
    "radial-gradient(ellipse 120% 55% at 50% -8%, rgba(217, 119, 6, 0.16), transparent 58%), radial-gradient(ellipse 70% 45% at -10% 70%, rgba(154, 0, 43, 0.1), transparent 55%), radial-gradient(ellipse 80% 50% at 110% 85%, rgba(100, 116, 139, 0.12), transparent 55%), linear-gradient(165deg, #fbf7f0 0%, #f7f1e8 42%, #f0e6d8 100%)",
  ink: "#1a0508",
  muted: "#6b5c56",
  faint: "#9a8a82",
  accent: "#b45309",
  accentSoft: "rgba(180, 83, 9, 0.4)",
  bar: "linear-gradient(90deg, #ca8a04 0%, #94a3b8 50%, #ad4b32 100%)",
  watermark: "#000000",
  hatch: "#1a0508",
  hatchOpacity: 0.05,
  vignette:
    "radial-gradient(ellipse 85% 75% at 50% 45%, transparent 40%, rgba(26, 5, 8, 0.06) 100%)",
  valueDefault: "#b45309",
  valueGold: "#ca8a04",
  valueSilver: "#64748b",
  valueBronze: "#ad4b32",
};
