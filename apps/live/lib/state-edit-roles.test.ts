import { describe, expect, it } from "vitest";
import { hasStateEditorRole } from "./state-edit-roles";

const wcif = {
  persons: [
    { wcaId: "2015ORGA01", roles: ["organizer"] },
    { wcaId: "2014DELE01", roles: ["delegate"] },
    { wcaId: "2016TRAI01", roles: ["trainee-delegate"] },
    { wcaId: "2017COMP01", roles: ["competitor"] },
    { wcaId: "2018NONE01" },
    { wcaId: null, roles: ["organizer"] },
  ],
};

describe("hasStateEditorRole", () => {
  it("allows organizers and delegates", () => {
    expect(hasStateEditorRole(wcif, "2015ORGA01")).toBe(true);
    expect(hasStateEditorRole(wcif, "2014DELE01")).toBe(true);
    expect(hasStateEditorRole(wcif, "2016TRAI01")).toBe(true);
  });

  it("rejects other roles, missing roles and unknown people", () => {
    expect(hasStateEditorRole(wcif, "2017COMP01")).toBe(false);
    expect(hasStateEditorRole(wcif, "2018NONE01")).toBe(false);
    expect(hasStateEditorRole(wcif, "2019MISS01")).toBe(false);
  });

  it("rejects missing ids and malformed WCIF", () => {
    expect(hasStateEditorRole(wcif, null)).toBe(false);
    expect(hasStateEditorRole(null, "2015ORGA01")).toBe(false);
    expect(hasStateEditorRole({}, "2015ORGA01")).toBe(false);
  });
});
