import { describe, expect, it } from "vitest";
import { liveCompetitionTabs } from "./live-competition-tab-list";

describe("liveCompetitionTabs", () => {
  it("labels the attendance tab Registro and hides Sorteo from the public", () => {
    const tabs = liveCompetitionTabs("Comp2026");
    expect(tabs.map((tab) => tab.label)).toEqual([
      "Rondas",
      "Programa",
      "Asignaciones",
      "Registro",
      "Podios",
      "Récords",
      "Estadísticas",
      "Competidores",
    ]);
    expect(tabs.find((tab) => tab.key === "registro")?.href).toBe(
      "/Comp2026/registro",
    );
  });

  it("adds Sorteo after Registro for organizers and delegates", () => {
    const tabs = liveCompetitionTabs("Comp2026", true);
    expect(tabs.map((tab) => tab.key)).toEqual([
      "rounds",
      "schedule",
      "assignments",
      "registro",
      "sorteo",
      "podiums",
      "records",
      "stats",
      "competitors",
    ]);
  });
});
