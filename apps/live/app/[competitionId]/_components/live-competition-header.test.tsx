import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { LiveCompetitionMeta } from "@/lib/types";
import { LiveCompetitionHeader } from "./live-competition-header";

const competition: LiveCompetitionMeta = {
  id: "Example2026",
  name: "Example Open 2026",
  scoretakingSoftware: "internal",
  startDate: "2026-12-26",
  endDate: "2026-12-26",
  city: "Guadalajara, Jalisco",
  venue: null,
  registrationOpen: null,
  registrationClose: null,
  onTheSpotRegistration: false,
  registrationFull: false,
  cancelledAt: null,
  useWcaRegistration: true,
};

describe("LiveCompetitionHeader", () => {
  it("hides the QR download from the public", () => {
    render(
      <LiveCompetitionHeader
        competition={competition}
        officialLiveUrl="https://www.worldcubeassociation.org/competitions/Example2026/live"
      />,
    );

    expect(
      screen.queryByRole("button", { name: "QR" }),
    ).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Todas en vivo" })).toBeVisible();
  });

  it("lets organizers and delegates open the competition QR", () => {
    render(
      <LiveCompetitionHeader
        competition={competition}
        officialLiveUrl="https://www.worldcubeassociation.org/competitions/Example2026/live"
        canManage
      />,
    );

    expect(screen.getByRole("button", { name: "QR" })).toBeVisible();
  });
});
