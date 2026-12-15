/** Convert a `data:` URL into a `File` for dropzone / FileUploader restore. */
export function dataUrlToFile(dataUrl: string, filename: string): File | null {
  const match = /^data:([^;,]+)?(?:;base64)?,([\s\S]+)$/i.exec(dataUrl);
  if (!match) return null;

  const mime = match[1]?.trim() || "application/octet-stream";
  const payload = match[2] ?? "";
  const isBase64 = /;base64/i.test(dataUrl.slice(0, dataUrl.indexOf(",") + 1));

  try {
    const bytes = isBase64
      ? Uint8Array.from(atob(payload), (c) => c.charCodeAt(0))
      : new TextEncoder().encode(decodeURIComponent(payload));
    return new File([bytes], filename, { type: mime });
  } catch {
    return null;
  }
}
