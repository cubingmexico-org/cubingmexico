import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { LiveCheckInPayload } from "@/lib/build-check-in-payload";
import { LiveCheckInView } from "./live-check-in-view";

vi.mock("../_lib/actions", () => ({
  reassignStaffAssignment: vi.fn(),
  refreshLiveCheckInRoster: vi.fn(async () => ({ ok: true })),
  setCheckInStatus: vi.fn(),
  setCompetitorState: vi.fn(),
}));

function payload(
  overrides: Partial<LiveCheckInPayload> = {},
): LiveCheckInPayload {
  return {
    persons: [
      {
        wcaUserId: 1,
        name: "Ana Competidora",
        wcaId: "2020ANA01",
        registrantId: 1,
        countryIso2: "MX",
        status: "pending",
        staffAssignmentCount: 0,
        isOrganizerOrDelegate: false,
        hasExplicitStaffRole: false,
      },
    ],
    counts: { total: 1, present: 0, absent: 0, pending: 1 },
    uncovered: [],
    competition: {
      id: "Foo2026",
      name: "Foo 2026",
      scoretakingSoftware: "internal",
      startDate: "2099-01-01",
      endDate: "2099-01-01",
      city: "Guadalajara",
      venue: null,
      registrationOpen: "2026-12-01T00:00:00.000Z",
      registrationClose: "2026-12-20T00:00:00.000Z",
      onTheSpotRegistration: true,
      registrationFull: false,
      cancelledAt: null,
      useWcaRegistration: true,
    },
    canManage: false,
    allStates: [],
    canEditStates: false,
    giveawayPersons: [],
    ...overrides,
  };
}

describe("LiveCheckInView on-the-spot controls", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("hides the WCA walk-in controls from the public", () => {
    render(<LiveCheckInView competitionId="Foo2026" initial={payload()} />);

    expect(
      screen.queryByRole("link", { name: "Agregar en el lugar (WCA)" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Actualizar lista" }),
    ).not.toBeInTheDocument();
  });

  it("shows the WCA walk-in link and roster refresh for managers", () => {
    vi.stubEnv("WCA_ORIGIN", "");
    render(
      <LiveCheckInView
        competitionId="Foo2026"
        initial={payload({ canManage: true })}
      />,
    );

    const link = screen.getByRole("link", {
      name: "Agregar en el lugar (WCA)",
    });
    expect(link).toHaveAttribute(
      "href",
      "https://www.worldcubeassociation.org/competitions/Foo2026/registrations/add",
    );
    expect(link).toHaveAttribute("target", "_blank");
    expect(link).toHaveAttribute("rel", "noopener noreferrer");
    expect(
      screen.getByRole("button", { name: "Actualizar lista" }),
    ).toBeVisible();
    expect(
      screen.getByText(
        "La inscripción en el lugar está habilitada. Agrega al competidor en la WCA.",
      ),
    ).toBeVisible();
    expect(
      screen.getByText(
        "El competidor se guarda en la WCA. Después actualiza esta lista.",
      ),
    ).toBeVisible();
  });

  it("disables the WCA walk-in button when registration is full", () => {
    render(
      <LiveCheckInView
        competitionId="Foo2026"
        initial={payload({
          canManage: true,
          competition: {
            ...payload().competition,
            registrationFull: true,
          },
        })}
      />,
    );

    expect(
      screen.queryByRole("link", { name: "Agregar en el lugar (WCA)" }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Agregar en el lugar (WCA)" }),
    ).toBeDisabled();
    expect(
      screen.getByText("El cupo de competidores está lleno."),
    ).toBeVisible();
  });
});
