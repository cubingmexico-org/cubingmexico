export type ElementType = "text" | "rectangle" | "circle" | "image" | "qrcode";

interface DropShadow {
  enabled: boolean;
  offsetX: number;
  offsetY: number;
  blur: number;
  color: string;
}

export interface CanvasElement {
  id: string;
  type: ElementType;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
  content?: string;
  opacity?: number;
  fontFamily?: string;
  fontSize?: number;
  fontWeight?: "normal" | "bold"; // | "bolder" | "lighter" | number;
  textAlign?: "center" | "end" | "left" | "right" | "start";
  color?: string;
  letterSpacing?: number;
  lineHeight?: number;
  dropShadow?: DropShadow;
  backgroundColor?: string;
  imageUrl?: string;
  borderRadius?: number;
  keepAspectRatio?: boolean;
  isFlag?: boolean;
  /** Gap between event icons when imageUrl is `/events.svg`. */
  iconSpacing?: number;
  /**
   * Which community to bind for `@comunidad` / community logo.
   * `"first"` = first by name, `"all"` = joined names (text only), or a community id.
   */
  communityId?: string | "all" | "first";
  qrData?: string;
  qrForeground?: string;
  qrBackground?: string;
  qrErrorCorrection?: "L" | "M" | "Q" | "H";
  qrDataSource?:
    | "cubing-mexico-live"
    /** @deprecated Prefer cubing-mexico-live; kept for old badge designs. */
    | "wca-live"
    | "wca-integrated-results"
    | "competition-groups"
    | "cubing-mexico-assignments"
    | "custom";
  qrIncludeIcon?: boolean;
}

/** Serialized badge design, as saved to the cloud or exported as JSON. */
export interface BadgeDesignFile {
  elements: { front: CanvasElement[]; back: CanvasElement[] };
  canvasWidth: number;
  canvasHeight: number;
  backgroundImage?: string;
  backgroundImageBack?: string;
  enableBackSide: boolean;
}

export interface CanvasState {
  elements: {
    front: CanvasElement[];
    back: CanvasElement[];
  };
  enableBackSide: boolean;
  setEnableBackSide: (enable: boolean) => void;
  activeSide: "front" | "back";
  setActiveSide: (side: "front" | "back") => void;
  selectedElementId: string | null;
  canvasWidth: number;
  canvasHeight: number;
  backgroundImage?: string;
  backgroundImageBack?: string;
}
