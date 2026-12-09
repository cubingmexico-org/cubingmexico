import { describe, expect, it } from "vitest";
import type { Competition } from "@/types/wca";
import {
  buildStaffMentionItems,
  delegateMentionId,
  organizerMentionId,
  resolveStaffMention,
} from "./staff-mentions";

const competition = {
  delegates: [{ name: "Delia Delegada" }, { name: "Diego Delegado" }],
  organizers: [{ name: "Óscar Organizador" }, { name: "Olga Organizadora" }],
} as unknown as Competition;

describe("staff mentions", () => {
  it("builds choosable items for each staff member plus all-lists", () => {
    expect(buildStaffMentionItems(competition)).toEqual([
      "Delegados",
      "Delegado · Delia Delegada",
      "Delegado · Diego Delegado",
      "Organizadores",
      "Organizador · Óscar Organizador",
      "Organizador · Olga Organizadora",
    ]);
  });

  it("resolves all delegates and a single delegate", () => {
    expect(resolveStaffMention("Delegados", competition)).toBe(
      "Delia Delegada y Diego Delegado",
    );
    expect(
      resolveStaffMention(delegateMentionId("Delia Delegada"), competition),
    ).toBe("Delia Delegada");
  });

  it("resolves all organizers and a single organizer", () => {
    expect(resolveStaffMention("Organizadores", competition)).toBe(
      "Óscar Organizador y Olga Organizadora",
    );
    expect(
      resolveStaffMention(organizerMentionId("Olga Organizadora"), competition),
    ).toBe("Olga Organizadora");
  });

  it("returns null for unknown individual staff", () => {
    expect(
      resolveStaffMention(delegateMentionId("Nadie"), competition),
    ).toBeNull();
  });
});
