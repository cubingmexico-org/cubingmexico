/** Loads an image; resolves to null instead of rejecting when it fails. */
export function loadImage(
  src: string,
  { crossOrigin }: { crossOrigin?: "anonymous" } = {},
): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    if (crossOrigin) img.crossOrigin = crossOrigin;
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

const FOREIGN_OBJECT_RE =
  /<foreignObject\b[^>]*\/>|<foreignObject\b[\s\S]*?<\/foreignObject>/gi;

/**
 * Loads an SVG without `<foreignObject>` elements. Browsers taint the canvas when
 * an SVG containing them is drawn (Illustrator exports add an empty one), which
 * makes `canvas.toBlob()` throw a SecurityError.
 */
export async function loadSvgImage(
  src: string,
): Promise<HTMLImageElement | null> {
  try {
    const response = await fetch(src);
    if (!response.ok) return null;
    const svg = (await response.text()).replace(FOREIGN_OBJECT_RE, "");
    const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
    try {
      return await loadImage(url);
    } finally {
      URL.revokeObjectURL(url);
    }
  } catch {
    return null;
  }
}

export function fillWhite(ctx: CanvasRenderingContext2D): void {
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
}

/** Tints the image with a solid color, keeping its alpha. */
export function createTintedCanvas(
  img: HTMLImageElement,
  color: string,
  size: number,
): HTMLCanvasElement | null {
  const tempCanvas = document.createElement("canvas");
  tempCanvas.width = size;
  tempCanvas.height = size;
  const tempCtx = tempCanvas.getContext("2d");
  if (!tempCtx) return null;

  tempCtx.drawImage(img, 0, 0, size, size);
  tempCtx.globalCompositeOperation = "source-in";
  tempCtx.fillStyle = color;
  tempCtx.fillRect(0, 0, size, size);
  return tempCanvas;
}

/** Draws the image tinted with a solid color, keeping its alpha. */
export function drawTintedImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  color: string,
  x: number,
  y: number,
  size: number,
): void {
  const tinted = createTintedCanvas(img, color, size);
  if (!tinted) return;
  ctx.drawImage(tinted, x, y, size, size);
}
