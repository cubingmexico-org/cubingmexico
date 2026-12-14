import JSZip from "jszip";

export type BadgeSide = "front" | "back";

/** Replaces whitespace so names work as file names. */
export function fileSafeName(name: string): string {
  return name.replace(/\s/g, "_");
}

export function badgeFileName(
  person: { name: string },
  side: BadgeSide,
  extension: string,
): string {
  return `${fileSafeName(person.name)}_badge_${side}.${extension}`;
}

export function downloadUrl(url: string, filename: string): void {
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  downloadUrl(url, filename);
  URL.revokeObjectURL(url);
}

const TAINTED_CANVAS_MESSAGE =
  "No se pudo exportar el gafete: una imagen remota bloqueó el canvas. Revisa logos y avatares.";

function isSecurityError(error: unknown): boolean {
  return (
    error instanceof DOMException &&
    (error.name === "SecurityError" || error.code === 18)
  );
}

export function canvasToBlob(
  canvas: HTMLCanvasElement,
  type?: string,
  quality?: number,
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    try {
      canvas.toBlob(
        (blob) => {
          if (!blob) {
            reject(new Error(TAINTED_CANVAS_MESSAGE));
            return;
          }
          resolve(blob);
        },
        type,
        quality,
      );
    } catch (error) {
      reject(
        isSecurityError(error) ? new Error(TAINTED_CANVAS_MESSAGE) : error,
      );
    }
  });
}

/** A JPEG data URL's base64 payload, for adding to a ZIP without decoding. */
export function canvasToJpegBase64(canvas: HTMLCanvasElement): string {
  try {
    const dataUrl = canvas.toDataURL("image/jpeg", 0.95);
    const base64 = dataUrl.split(",")[1];
    if (!base64) throw new Error(TAINTED_CANVAS_MESSAGE);
    return base64;
  } catch (error) {
    if (isSecurityError(error)) throw new Error(TAINTED_CANVAS_MESSAGE);
    throw error;
  }
}

export function canvasToPngDataUrl(canvas: HTMLCanvasElement): string {
  try {
    return canvas.toDataURL("image/png", 1.0);
  } catch (error) {
    if (isSecurityError(error)) throw new Error(TAINTED_CANVAS_MESSAGE);
    throw error;
  }
}

export async function downloadZip(
  fill: (zip: JSZip) => Promise<void>,
  filename: string,
): Promise<void> {
  const zip = new JSZip();
  await fill(zip);
  downloadBlob(await zip.generateAsync({ type: "blob" }), filename);
}
