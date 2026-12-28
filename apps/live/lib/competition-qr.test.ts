import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  COMPETITION_QR_LOGO_HALO_RATIO,
  COMPETITION_QR_LOGO_RATIO,
  COMPETITION_QR_SIZE,
  competitionQrFilename,
  competitionQrOptions,
  competitionQrUrl,
  generateCompetitionQrPngBlob,
} from "./competition-qr";

const toDataURL = vi.hoisted(() =>
  vi.fn(async () => "data:image/png;base64,qr"),
);
vi.mock("qrcode", () => ({ default: { toDataURL } }));

class FakeImage {
  onload: (() => void) | null = null;
  onerror: ((error: unknown) => void) | null = null;

  set src(_value: string) {
    queueMicrotask(() => this.onload?.());
  }
}

function fakeCanvas() {
  const ctx = {
    fillStyle: "",
    globalCompositeOperation: "source-over",
    fillRect: vi.fn(),
    drawImage: vi.fn(),
  };
  return {
    width: 0,
    height: 0,
    getContext: () => ctx,
    toBlob: (callback: (blob: Blob | null) => void) => {
      callback(new Blob(["png"], { type: "image/png" }));
    },
  };
}

describe("competition QR", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    toDataURL.mockClear();
  });

  it("encodes the competition Live URL used by blank badges", () => {
    vi.stubEnv("NEXT_PUBLIC_LIVE_URL", "");
    expect(competitionQrUrl("Example2026")).toBe(
      "https://live.cubingmexico.net/Example2026",
    );
  });

  it("uses NEXT_PUBLIC_LIVE_URL when set", () => {
    vi.stubEnv("NEXT_PUBLIC_LIVE_URL", "https://live.example.test/");
    expect(competitionQrUrl("Example2026")).toBe(
      "https://live.example.test/Example2026",
    );
  });

  it("names the download after the competition", () => {
    expect(competitionQrFilename("Example2026")).toBe(
      "Example2026-live-qr.png",
    );
  });

  it("matches the organizer Live badge QR options", () => {
    expect(competitionQrOptions()).toEqual({
      errorCorrectionLevel: "H",
      margin: 1,
      width: COMPETITION_QR_SIZE,
      color: { dark: "#000000", light: "#ffffff" },
    });
  });

  it("keeps the badge logo size and adds a quiet halo", () => {
    expect(COMPETITION_QR_LOGO_RATIO).toBe(0.25);
    expect(COMPETITION_QR_LOGO_HALO_RATIO).toBe(0.025);
  });

  describe("generation", () => {
    beforeEach(() => {
      vi.stubGlobal("Image", FakeImage);
      vi.stubGlobal("document", {
        createElement: (tag: string) => {
          if (tag === "canvas") return fakeCanvas();
          throw new Error(`Unexpected element: ${tag}`);
        },
      });
    });

    it("asks qrcode for the competition Live URL with badge styling", async () => {
      vi.stubEnv("NEXT_PUBLIC_LIVE_URL", "");
      const blob = await generateCompetitionQrPngBlob("Example2026");

      expect(blob.type).toBe("image/png");
      expect(toDataURL).toHaveBeenCalledWith(
        "https://live.cubingmexico.net/Example2026",
        {
          errorCorrectionLevel: "H",
          margin: 1,
          width: COMPETITION_QR_SIZE,
          color: { dark: "#000000", light: "#ffffff" },
        },
      );
    });
  });
});
