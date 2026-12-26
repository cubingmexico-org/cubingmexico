import QRCode from "qrcode";
import type { CanvasElement } from "@/types/canvas";
import { liveUrl } from "@workspace/shared/live-urls";
import { createTintedCanvas, loadImage } from "./canvas-images";
import { isBlankBadge } from "./placeholders";
import type { BadgePreviewData } from "./preview-canvas";

const QR_LOGOS: Partial<
  Record<
    NonNullable<CanvasElement["qrDataSource"]>,
    { src: string; name: string }
  >
> = {
  "cubing-mexico-live": { src: "/logo-mono.svg", name: "Cubing México Live" },
  /** Legacy designs still render with the Cubing México mark. */
  "wca-live": { src: "/logo-mono.svg", name: "Cubing México Live" },
  "cubing-mexico-assignments": {
    src: "/logo-mono.svg",
    name: "Cubing México Live Asignaciones",
  },
  "wca-integrated-results": { src: "/wca.svg", name: "WCA Live" },
  "competition-groups": {
    src: "/competition-groups.svg",
    name: "Competition Groups",
  },
};

function cubingMexicoCompetitorPersonKey(person: {
  wcaId: string | null;
  registrantId: number | null;
}): string | null {
  if (person.wcaId) return person.wcaId;
  if (person.registrantId != null) return `r-${person.registrantId}`;
  return null;
}

/** Person page on Cubing México Live for this competition (results + assignments). */
function cubingMexicoCompetitorUrl(
  competitionId: string,
  person: { wcaId: string | null; registrantId: number | null },
): string | undefined {
  const personKey = cubingMexicoCompetitorPersonKey(person);
  if (!personKey) return undefined;
  return liveUrl(
    `/${competitionId}/competitors/${encodeURIComponent(personKey)}`,
  );
}

function getQrData(
  element: CanvasElement,
  { person, competitionId }: BadgePreviewData,
): string | undefined {
  switch (element.qrDataSource) {
    case "cubing-mexico-live":
    case "wca-live": // deprecated classic WCA Live → Cubing México Live
    case "cubing-mexico-assignments": // deprecated; unified into cubing-mexico-live
      if (isBlankBadge(person)) return liveUrl(`/${competitionId}`);
      return (
        cubingMexicoCompetitorUrl(competitionId, person) ??
        liveUrl(`/${competitionId}`)
      );
    case "wca-integrated-results":
      return `https://www.worldcubeassociation.org/competitions/${competitionId}/live`;
    case "competition-groups":
      if (isBlankBadge(person)) return undefined;
      return `https://www.competitiongroups.com/competitions/${competitionId}/persons/${person.registrantId}`;
    default:
      return element.qrData;
  }
}

const QR_LOGO_RATIO = 0.25;
/** White quiet halo around the mark, as a fraction of the QR size. */
const QR_LOGO_HALO_RATIO = 0.025;

/** Draws a logo in the QR center with a halo that follows the mark. */
async function drawQrLogo(
  ctx: CanvasRenderingContext2D,
  element: CanvasElement,
  logo: { src: string; name: string },
): Promise<void> {
  const logoImg = await loadImage(logo.src, { crossOrigin: "anonymous" });
  if (!logoImg) {
    console.error(`Failed to load ${logo.name} logo`);
    return;
  }

  const size = Math.min(element.width, element.height);
  const logoSize = Math.round(size * QR_LOGO_RATIO);
  const logoX = Math.round(element.x + (element.width - logoSize) / 2);
  const logoY = Math.round(element.y + (element.height - logoSize) / 2);
  const halo = Math.max(2, Math.round(size * QR_LOGO_HALO_RATIO));
  const background = element.qrBackground || "#ffffff";
  const foreground = element.qrForeground || "#000000";
  const haloLogo = createTintedCanvas(logoImg, background, logoSize);
  const markLogo = createTintedCanvas(logoImg, foreground, logoSize);
  if (!haloLogo || !markLogo) return;

  const radiusSq = halo * halo;
  for (let dy = -halo; dy <= halo; dy += 1) {
    for (let dx = -halo; dx <= halo; dx += 1) {
      if (dx * dx + dy * dy > radiusSq) continue;
      ctx.drawImage(haloLogo, logoX + dx, logoY + dy);
    }
  }
  ctx.drawImage(markLogo, logoX, logoY);
}

export async function drawQrCode(
  ctx: CanvasRenderingContext2D,
  element: CanvasElement,
  data: BadgePreviewData,
): Promise<void> {
  const qrData = getQrData(element, data);
  if (!qrData) return;

  try {
    const qrDataUrl = await QRCode.toDataURL(qrData, {
      errorCorrectionLevel:
        element.qrDataSource === "cubing-mexico-live" ||
        element.qrDataSource === "wca-live" ||
        element.qrDataSource === "cubing-mexico-assignments" ||
        element.qrDataSource === "wca-integrated-results"
          ? "H"
          : element.qrErrorCorrection || "M",
      margin: 1,
      width: element.width,
      color: {
        dark: element.qrForeground || "#000000",
        light: element.qrBackground || "#ffffff",
      },
    });

    const qrImg = await loadImage(qrDataUrl);
    if (!qrImg) {
      console.error("Failed to load QR code");
      return;
    }
    ctx.drawImage(qrImg, element.x, element.y, element.width, element.height);

    const logo =
      element.qrIncludeIcon && element.qrDataSource
        ? QR_LOGOS[element.qrDataSource]
        : undefined;
    if (logo) {
      await drawQrLogo(ctx, element, logo);
    }
  } catch (error) {
    console.error("Failed to generate QR code:", error);
  }
}
