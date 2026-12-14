"use client";

import {
  useRef,
  useState,
  type ReactNode,
  type Ref,
  type RefObject,
} from "react";
import { toBlob } from "html-to-image";
import { Loader2, Share2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@workspace/ui/components/button";
import { reportError } from "../report-error";

type Props = {
  filename: string;
  shareUrl: string;
  shareText: string;
  shareTitle: string;
  renderCard: (ref: Ref<HTMLDivElement>) => ReactNode;
  size?: "sm" | "default";
  className?: string;
  label?: string;
  disabled?: boolean;
  /** Shown as the button title while disabled (e.g. why sharing is unavailable). */
  disabledTitle?: string;
  /**
   * Mount the (heavy) card only while capturing it, instead of keeping it
   * offscreen at all times. Use when a page renders many share buttons.
   */
  lazy?: boolean;
};

function canShareFile(file: File): boolean {
  return (
    typeof navigator !== "undefined" &&
    typeof navigator.share === "function" &&
    typeof navigator.canShare === "function" &&
    navigator.canShare({ files: [file] })
  );
}

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

function normalizeCaptureError(error: unknown): Error {
  if (error instanceof Error) return error;
  if (typeof Event !== "undefined" && error instanceof Event) {
    const target = error.target;
    const detail =
      target instanceof HTMLImageElement
        ? `image ${target.currentSrc || target.src}`
        : error.type;
    return new Error(`No se pudo generar la imagen (${detail})`);
  }
  return new Error("No se pudo generar la imagen");
}

const IMAGE_WAIT_MS = 8_000;

function imageSrc(img: HTMLImageElement): string {
  return img.currentSrc || img.src || "";
}

function isUnusableImageSrc(src: string): boolean {
  if (!src) return true;
  // Browsers resolve empty/relative src to the document URL, which is not an image.
  if (typeof window !== "undefined" && src === window.location.href) {
    return true;
  }
  return src.startsWith("data:application/json");
}

async function waitForImages(node: HTMLElement): Promise<void> {
  const images = Array.from(node.querySelectorAll("img"));

  await Promise.all(
    images.map(async (img) => {
      const src = imageSrc(img);
      // Drop empty / document-URL / JSON-error srcs so html-to-image does not fail.
      if (isUnusableImageSrc(src)) {
        img.remove();
        return;
      }

      if (!img.complete) {
        await new Promise<void>((resolve) => {
          const done = () => {
            window.clearTimeout(timeout);
            resolve();
          };
          const timeout = window.setTimeout(done, IMAGE_WAIT_MS);
          img.addEventListener("load", done, { once: true });
          img.addEventListener("error", done, { once: true });
        });
      }

      if (img.naturalWidth === 0) {
        img.remove();
      }
    }),
  );
}

async function waitForShareAssets(node: HTMLElement): Promise<void> {
  try {
    await document.fonts.ready;
  } catch {
    // ignore
  }

  const deadline = Date.now() + 2000;
  while (Date.now() < deadline) {
    if (
      node.querySelectorAll('[data-share-event-icon="pending"]').length === 0
    ) {
      break;
    }
    await new Promise((resolve) => window.setTimeout(resolve, 40));
  }

  await waitForImages(node);
}

async function captureNode(node: HTMLElement): Promise<Blob> {
  await waitForShareAssets(node);

  try {
    const blob = await toBlob(node, {
      pixelRatio: 2,
      cacheBust: false,
      style: {
        colorScheme: "light",
      },
    });
    if (!blob) {
      throw new Error("No se pudo generar la imagen");
    }
    return blob;
  } catch (error) {
    throw normalizeCaptureError(error);
  }
}

/** Wait for the lazily mounted card to commit and paint. */
async function waitForCardNode(
  ref: RefObject<HTMLDivElement | null>,
): Promise<HTMLDivElement | null> {
  const deadline = Date.now() + 2000;
  while (Date.now() < deadline) {
    await new Promise((resolve) => requestAnimationFrame(resolve));
    if (ref.current) {
      await new Promise((resolve) => requestAnimationFrame(resolve));
      return ref.current;
    }
  }
  return null;
}

export function ShareButton({
  filename,
  shareUrl,
  shareText,
  shareTitle,
  renderCard,
  size = "sm",
  className,
  label = "Compartir",
  disabled = false,
  disabledTitle,
  lazy = false,
}: Props) {
  const cardRef = useRef<HTMLDivElement>(null);
  const [busy, setBusy] = useState(false);
  const isDisabled = disabled || busy;

  const textWithUrl = shareText.includes(shareUrl)
    ? shareText
    : `${shareText}\n\n${shareUrl}`;

  async function handleShare() {
    if (isDisabled) return;

    setBusy(true);
    try {
      const node = lazy ? await waitForCardNode(cardRef) : cardRef.current;
      if (!node) throw new Error("No se pudo generar la imagen");
      const blob = await captureNode(node);
      const file = new File([blob], filename, { type: "image/png" });

      if (canShareFile(file)) {
        try {
          await navigator.share({
            files: [file],
            title: shareTitle,
            text: textWithUrl,
          });
          return;
        } catch (error) {
          if (error instanceof DOMException && error.name === "AbortError") {
            return;
          }
        }
      }

      downloadBlob(blob, filename);
      toast.success("Imagen descargada");
    } catch (error) {
      reportError(normalizeCaptureError(error));
      toast.error("No se pudo generar la imagen para compartir");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <div
        className={
          className ?? "flex flex-wrap items-center justify-center gap-2"
        }
      >
        <Button
          type="button"
          variant="outline"
          size={size}
          onClick={() => void handleShare()}
          disabled={isDisabled}
          aria-busy={busy}
          title={disabled && disabledTitle ? disabledTitle : undefined}
        >
          {busy ? (
            <Loader2 className="size-4 animate-spin" />
          ) : (
            <Share2 className="size-4" />
          )}
          {label}
        </Button>
      </div>

      {!lazy || busy ? (
        <div
          aria-hidden
          className="pointer-events-none fixed top-0 -left-[12000px] z-[-1]"
        >
          {renderCard(cardRef)}
        </div>
      ) : null}
    </>
  );
}
