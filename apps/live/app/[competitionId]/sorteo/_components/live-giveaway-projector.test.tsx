import { StrictMode } from "react";
import { render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { GiveawayPerson } from "@/lib/giveaway";
import { LiveGiveawayProjector } from "./live-giveaway-projector";

function person(
  partial: Partial<GiveawayPerson> & Pick<GiveawayPerson, "wcaUserId" | "name">,
): GiveawayPerson {
  return {
    wcaId: null,
    registrantId: partial.wcaUserId,
    countryIso2: "MX",
    status: "present",
    isCompeting: true,
    isOrganizerOrDelegate: false,
    hasExplicitStaffRole: false,
    ...partial,
  };
}

const eligible = [
  person({ wcaUserId: 1, name: "Ana Competidora" }),
  person({ wcaUserId: 2, name: "Beto Competidor" }),
];

describe("LiveGiveawayProjector", () => {
  it("finishes a spin in Strict Mode and announces a winner", async () => {
    window.matchMedia = vi.fn().mockReturnValue({
      matches: false,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    });

    const onWinner = vi.fn();
    render(
      <StrictMode>
        <LiveGiveawayProjector
          competitionName="Comp 2026"
          eligible={eligible}
          winners={[]}
          spinToken={1}
          onSpin={vi.fn()}
          onWinner={onWinner}
          onClose={vi.fn()}
        />
      </StrictMode>,
    );

    expect(screen.getByText("Girando…")).toBeInTheDocument();
    expect(
      screen.getByRole("img", { name: "Ruleta del sorteo" }),
    ).toBeInTheDocument();

    await waitFor(
      () => {
        expect(screen.queryByText("Girando…")).not.toBeInTheDocument();
        expect(onWinner).toHaveBeenCalledTimes(1);
      },
      { timeout: 7000 },
    );

    const winner = onWinner.mock.calls[0]?.[0] as GiveawayPerson;
    expect(eligible.map((entry) => entry.name)).toContain(winner.name);
    expect(screen.getAllByText(winner.name).length).toBeGreaterThan(0);
  });
});
