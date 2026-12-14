import "server-only";
import sharp from "sharp";

/** Soft target size for share-card images returned to the browser. */
export const SHARE_IMAGE_MAX_BYTES = 2_000_000;
/** Refuse to process anything larger than this even with re-encode. */
export const SHARE_IMAGE_HARD_MAX_BYTES = 12_000_000;
const SHARE_IMAGE_MAX_DIMENSION = 1600;

export type PrepareShareImageResult =
  | { ok: true; body: Buffer; contentType: string }
  | { ok: false; error: string; status: number };

/**
 * Pass through small images; re-encode/resize oversized ones so html-to-image
 * can embed them without hitting the previous hard 2MB JSON error.
 */
export async function prepareShareImageBuffer(
  buffer: ArrayBuffer,
  contentType: string,
): Promise<PrepareShareImageResult> {
  if (buffer.byteLength === 0) {
    return { ok: false, error: "Empty image", status: 400 };
  }
  if (buffer.byteLength > SHARE_IMAGE_HARD_MAX_BYTES) {
    return { ok: false, error: "Image too large", status: 400 };
  }
  if (buffer.byteLength <= SHARE_IMAGE_MAX_BYTES) {
    return {
      ok: true,
      body: Buffer.from(buffer),
      contentType,
    };
  }

  try {
    const input = Buffer.from(buffer);
    let body = await sharp(input)
      .rotate()
      .resize({
        width: SHARE_IMAGE_MAX_DIMENSION,
        height: SHARE_IMAGE_MAX_DIMENSION,
        fit: "inside",
        withoutEnlargement: true,
      })
      .jpeg({ quality: 82, mozjpeg: true })
      .toBuffer();

    if (body.byteLength > SHARE_IMAGE_MAX_BYTES) {
      body = await sharp(body)
        .resize({
          width: 1024,
          height: 1024,
          fit: "inside",
          withoutEnlargement: true,
        })
        .jpeg({ quality: 70, mozjpeg: true })
        .toBuffer();
    }

    if (body.byteLength > SHARE_IMAGE_MAX_BYTES) {
      return { ok: false, error: "Image too large", status: 400 };
    }

    return { ok: true, body, contentType: "image/jpeg" };
  } catch {
    return { ok: false, error: "Image processing failed", status: 400 };
  }
}
