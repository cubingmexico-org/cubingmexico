import QRCode from "qrcode";
import { cubingMexicoLiveUrl } from "@workspace/shared/live-urls";

/** Print-ready square used for posters and venue signs. */
export const COMPETITION_QR_SIZE = 2048;
export const COMPETITION_QR_FOREGROUND = "#000000";
export const COMPETITION_QR_BACKGROUND = "#ffffff";
export const COMPETITION_QR_LOGO_SRC = "/logo-mono.svg";
export const COMPETITION_QR_LOGO_RATIO = 0.25;
/** White quiet halo around the mark, as a fraction of the QR size. */
export const COMPETITION_QR_LOGO_HALO_RATIO = 0.025;

/** Same competition URL blank organizer badges encode. */
export function competitionQrUrl(competitionId: string): string {
  return cubingMexicoLiveUrl(competitionId);
}

export function competitionQrFilename(competitionId: string): string {
  return `${competitionId}-live-qr.png`;
}

export function competitionQrOptions(size = COMPETITION_QR_SIZE) {
  return {
    errorCorrectionLevel: "H" as const,
    margin: 1,
    width: size,
    color: {
      dark: COMPETITION_QR_FOREGROUND,
      light: COMPETITION_QR_BACKGROUND,
    },
  };
}

/** Loads an image; resolves to null instead of rejecting when it fails. */
function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

/** Tints the image with a solid color, keeping its alpha. */
function createTintedCanvas(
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

/** Draws the Cubing México mark in the QR center with a halo that follows the logo. */
async function drawQrLogo(
  ctx: CanvasRenderingContext2D,
  size: number,
): Promise<void> {
  const logoImg = await loadImage(COMPETITION_QR_LOGO_SRC);
  if (!logoImg) {
    console.error("Failed to load Cubing México Live logo");
    return;
  }

  const logoSize = Math.round(size * COMPETITION_QR_LOGO_RATIO);
  const logoX = Math.round((size - logoSize) / 2);
  const logoY = logoX;
  const halo = Math.max(4, Math.round(size * COMPETITION_QR_LOGO_HALO_RATIO));
  const whiteLogo = createTintedCanvas(
    logoImg,
    COMPETITION_QR_BACKGROUND,
    logoSize,
  );
  const blackLogo = createTintedCanvas(
    logoImg,
    COMPETITION_QR_FOREGROUND,
    logoSize,
  );
  if (!whiteLogo || !blackLogo) return;

  const radiusSq = halo * halo;
  for (let dy = -halo; dy <= halo; dy += 1) {
    for (let dx = -halo; dx <= halo; dx += 1) {
      if (dx * dx + dy * dy > radiusSq) continue;
      ctx.drawImage(whiteLogo, logoX + dx, logoY + dy);
    }
  }
  ctx.drawImage(blackLogo, logoX, logoY);
}

function canvasToPngBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (!blob) {
        reject(new Error("No se pudo generar el código QR."));
        return;
      }
      resolve(blob);
    }, "image/png");
  });
}

/** Renders a badge-style Live QR for the competition as a PNG blob. */
export async function generateCompetitionQrPngBlob(
  competitionId: string,
  size = COMPETITION_QR_SIZE,
): Promise<Blob> {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("No se pudo generar el código QR.");
  }

  const qrDataUrl = await QRCode.toDataURL(
    competitionQrUrl(competitionId),
    competitionQrOptions(size),
  );
  const qrImg = await loadImage(qrDataUrl);
  if (!qrImg) {
    throw new Error("No se pudo generar el código QR.");
  }

  ctx.fillStyle = COMPETITION_QR_BACKGROUND;
  ctx.fillRect(0, 0, size, size);
  ctx.drawImage(qrImg, 0, 0, size, size);
  await drawQrLogo(ctx, size);

  return canvasToPngBlob(canvas);
}

export function downloadCompetitionQrBlob(
  competitionId: string,
  blob: Blob,
): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = competitionQrFilename(competitionId);
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}
