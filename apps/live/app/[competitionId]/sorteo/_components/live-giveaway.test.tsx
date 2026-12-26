import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { GiveawayPerson } from "@/lib/giveaway";
import { LiveGiveaway } from "./live-giveaway";

function person(
  partial: Partial<GiveawayPerson> & Pick<GiveawayPerson, "wcaUserId" | "name">,
): GiveawayPerson {
  return {
    wcaId: null,
    registrantId: partial.wcaUserId,
    countryIso2: "MX",
    status: "pending",
    isCompeting: true,
    isOrganizerOrDelegate: false,
    hasExplicitStaffRole: false,
    ...partial,
  };
}

const roster: GiveawayPerson[] = [
  person({ wcaUserId: 1, name: "Ana Competidora", status: "present" }),
  person({
    wcaUserId: 2,
    name: "Beto Delegado",
    status: "present",
    isOrganizerOrDelegate: true,
  }),
  person({
    wcaUserId: 3,
    name: "Carla Organizadora",
    status: "present",
    isOrganizerOrDelegate: true,
  }),
  person({
    wcaUserId: 4,
    name: "Eva Staff",
    status: "present",
    isCompeting: false,
    hasExplicitStaffRole: true,
    registrantId: null,
  }),
];

describe("LiveGiveaway", () => {
  it("hides organizers and delegates while exclusion is on", () => {
    render(<LiveGiveaway competitionName="Comp 2026" persons={roster} />);

    expect(screen.getByText("1 en el sorteo")).toBeInTheDocument();
    expect(screen.getByText("2 excluidos")).toBeInTheDocument();
    expect(screen.getByText("Ana Competidora")).toBeInTheDocument();
    expect(screen.queryByText("Beto Delegado")).not.toBeInTheDocument();
    expect(screen.queryByText("Carla Organizadora")).not.toBeInTheDocument();
  });

  it("keeps organizers out after switching to Todos or selecting everyone", () => {
    render(<LiveGiveaway competitionName="Comp 2026" persons={roster} />);

    fireEvent.click(screen.getByRole("button", { name: "Todos" }));
    fireEvent.click(screen.getByRole("checkbox", { name: "Quitar todos" }));
    fireEvent.click(
      screen.getByRole("checkbox", { name: "Seleccionar todos" }),
    );

    expect(screen.getByText("1 en el sorteo")).toBeInTheDocument();
    expect(screen.queryByText("Beto Delegado")).not.toBeInTheDocument();
    expect(screen.queryByText("Carla Organizadora")).not.toBeInTheDocument();
  });

  it("shows organizers again when exclusion is turned off", () => {
    render(<LiveGiveaway competitionName="Comp 2026" persons={roster} />);

    fireEvent.click(
      screen.getByRole("switch", {
        name: "Excluir organizadores y delegados",
      }),
    );

    expect(screen.getByText("Beto Delegado")).toBeInTheDocument();
    expect(screen.getByText("Carla Organizadora")).toBeInTheDocument();
    expect(screen.getByText("3 en el sorteo")).toBeInTheDocument();
  });

  it("includes organizers in the staff audience when exclusion is off", () => {
    render(<LiveGiveaway competitionName="Comp 2026" persons={roster} />);

    fireEvent.click(screen.getByRole("button", { name: "Staff" }));

    expect(screen.getByText("Eva Staff")).toBeInTheDocument();
    expect(screen.queryByText("Beto Delegado")).not.toBeInTheDocument();
    expect(screen.queryByText("Carla Organizadora")).not.toBeInTheDocument();
    expect(screen.queryByText("Ana Competidora")).not.toBeInTheDocument();

    fireEvent.click(
      screen.getByRole("switch", {
        name: "Excluir organizadores y delegados",
      }),
    );

    expect(screen.getByText("Eva Staff")).toBeInTheDocument();
    expect(screen.getByText("Beto Delegado")).toBeInTheDocument();
    expect(screen.getByText("Carla Organizadora")).toBeInTheDocument();
    expect(screen.queryByText("Ana Competidora")).not.toBeInTheDocument();
  });
});
