import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { LiveCompetitionQrButton } from "./live-competition-qr-button";

const generateCompetitionQrPngBlob = vi.hoisted(() => vi.fn());
const downloadCompetitionQrBlob = vi.hoisted(() => vi.fn());

vi.mock("@/lib/competition-qr", async () => {
  const actual = await vi.importActual<typeof import("@/lib/competition-qr")>(
    "@/lib/competition-qr",
  );
  return {
    ...actual,
    generateCompetitionQrPngBlob,
    downloadCompetitionQrBlob,
  };
});

describe("LiveCompetitionQrButton", () => {
  beforeEach(() => {
    generateCompetitionQrPngBlob.mockReset();
    downloadCompetitionQrBlob.mockReset();
    generateCompetitionQrPngBlob.mockResolvedValue(
      new Blob(["png"], { type: "image/png" }),
    );
    URL.createObjectURL = vi.fn(() => "blob:competition-qr");
    URL.revokeObjectURL = vi.fn();
  });

  it("previews the competition Live QR and downloads the PNG", async () => {
    render(
      <LiveCompetitionQrButton
        competitionId="Example2026"
        competitionName="Example Open 2026"
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "QR" }));

    expect(
      await screen.findByRole("heading", {
        name: "Código QR de la competencia",
      }),
    ).toBeVisible();
    expect(
      await screen.findByRole("img", {
        name: "Código QR de Example Open 2026",
      }),
    ).toHaveAttribute("src", "blob:competition-qr");
    expect(
      screen.getByText("https://live.cubingmexico.net/Example2026"),
    ).toBeVisible();

    fireEvent.click(screen.getByRole("button", { name: "Descargar PNG" }));
    await waitFor(() => {
      expect(downloadCompetitionQrBlob).toHaveBeenCalledWith(
        "Example2026",
        expect.any(Blob),
      );
    });
  });
});
