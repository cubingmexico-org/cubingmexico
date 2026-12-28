import { describe, expect, it } from "vitest";
import type { CheckInPerson } from "./check-in";
import {
  checkInExportFilename,
  filterCheckInExportPersons,
  toCheckInCsv,
} from "./check-in-export";

function person(
  partial: Partial<CheckInPerson> & Pick<CheckInPerson, "name" | "status">,
): CheckInPerson {
  return {
    wcaUserId: 1,
    wcaId: "2015TEST01",
    registrantId: 12,
    countryIso2: "MX",
    staffAssignmentCount: 0,
    isOrganizerOrDelegate: false,
    hasExplicitStaffRole: false,
    ...partial,
  };
}

const roster: CheckInPerson[] = [
  person({
    wcaUserId: 1,
    registrantId: 1,
    name: "Ana",
    status: "present",
    stateName: "Jalisco",
  }),
  person({
    wcaUserId: 2,
    registrantId: 2,
    name: 'Beto "El Rápido"',
    wcaId: null,
    status: "absent",
  }),
  person({
    wcaUserId: 3,
    registrantId: 3,
    name: "Carla, Nueva",
    status: "pending",
    stateName: "Nuevo León",
  }),
];

describe("filterCheckInExportPersons", () => {
  it("returns every person for the all filter", () => {
    expect(filterCheckInExportPersons(roster, "all")).toHaveLength(3);
  });

  it("filters by check-in status", () => {
    expect(
      filterCheckInExportPersons(roster, "present").map((p) => p.name),
    ).toEqual(["Ana"]);
    expect(
      filterCheckInExportPersons(roster, "absent").map((p) => p.name),
    ).toEqual(['Beto "El Rápido"']);
    expect(
      filterCheckInExportPersons(roster, "pending").map((p) => p.name),
    ).toEqual(["Carla, Nueva"]);
  });
});

describe("toCheckInCsv", () => {
  it("writes a BOM, headers, and escaped cells", () => {
    const csv = toCheckInCsv(roster);
    expect(csv.startsWith("\uFEFF")).toBe(true);
    const [header, ana, beto, carla] = csv.slice(1).split("\n");
    expect(header).toBe("#,Nombre,WCA ID,Estado,Registro");
    expect(ana).toBe("1,Ana,2015TEST01,Jalisco,Presente");
    expect(beto).toBe('2,"Beto ""El Rápido""",,,Ausente');
    expect(carla).toBe('3,"Carla, Nueva",2015TEST01,Nuevo León,Pendiente');
  });
});

describe("checkInExportFilename", () => {
  it("uses a Spanish status slug", () => {
    expect(checkInExportFilename("Comp2026", "all")).toBe(
      "Comp2026-registro-todos.csv",
    );
    expect(checkInExportFilename("Comp2026", "present")).toBe(
      "Comp2026-registro-presentes.csv",
    );
    expect(checkInExportFilename("Comp2026", "absent")).toBe(
      "Comp2026-registro-ausentes.csv",
    );
    expect(checkInExportFilename("Comp2026", "pending")).toBe(
      "Comp2026-registro-pendientes.csv",
    );
  });
});
