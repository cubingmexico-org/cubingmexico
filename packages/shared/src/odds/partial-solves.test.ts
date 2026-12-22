import { describe, expect, it } from "vitest";
import {
  PARTIAL_DNF,
  parsePartialSolves,
  parsePartialToken,
  splitPartialSlots,
  updatePartialSlot,
} from "./partial-solves";

describe("parsePartialToken (timed)", () => {
  it("reads seconds with a decimal part as centiseconds", () => {
    expect(parsePartialToken("8.45", false)).toBe(845);
    expect(parsePartialToken("9.1", false)).toBe(910);
    expect(parsePartialToken("12", false)).toBe(1200);
  });

  it("accepts comma decimals and clock format", () => {
    expect(parsePartialToken("8,45", false)).toBe(845);
    expect(parsePartialToken("1:05.20", false)).toBe(6520);
    expect(parsePartialToken("1:5", false)).toBe(6500);
  });

  it("maps DNF and DNS to the DNF marker, case-insensitively", () => {
    expect(parsePartialToken("dnf", false)).toBe(PARTIAL_DNF);
    expect(parsePartialToken("DNS", false)).toBe(PARTIAL_DNF);
  });

  it("treats blank tokens as empty slots", () => {
    expect(parsePartialToken("   ", false)).toBeNull();
    expect(parsePartialToken("", true)).toBeNull();
  });

  it("rejects garbage, zero, and seconds >= 60 after minutes", () => {
    expect(parsePartialToken("abc", false)).toBe("invalid");
    expect(parsePartialToken("0", false)).toBe("invalid");
    expect(parsePartialToken("0.00", false)).toBe("invalid");
    expect(parsePartialToken("1:75.00", false)).toBe("invalid");
    expect(parsePartialToken("9.123", false)).toBe("invalid");
    expect(parsePartialToken("-3", false)).toBe("invalid");
  });

  it("rejects absurdly long times", () => {
    expect(parsePartialToken("99999", false)).toBe("invalid");
  });
});

describe("parsePartialToken (FMC)", () => {
  it("reads whole move counts", () => {
    expect(parsePartialToken("26", true)).toBe(26);
    expect(parsePartialToken(" 30 ", true)).toBe(30);
  });

  it("rejects decimals, zero, and counts above the WCA cap", () => {
    expect(parsePartialToken("26.5", true)).toBe("invalid");
    expect(parsePartialToken("0", true)).toBe("invalid");
    expect(parsePartialToken("81", true)).toBe("invalid");
  });

  it("still accepts DNF", () => {
    expect(parsePartialToken("DNF", true)).toBe(PARTIAL_DNF);
  });
});

describe("parsePartialSolves", () => {
  it("keeps positions of unreadable slots and skips empty ones", () => {
    const parsed = parsePartialSolves(["8.50", "", "oops", "DNF"], false);
    expect(parsed.values).toEqual([850, PARTIAL_DNF]);
    expect(parsed.invalidIndexes).toEqual([2]);
  });
});

describe("splitPartialSlots", () => {
  it("pads stored text to the slot count, keeping empty positions", () => {
    expect(splitPartialSlots("8.50,,DNF", 5)).toEqual([
      "8.50",
      "",
      "DNF",
      "",
      "",
    ]);
  });

  it("returns blank slots when nothing is stored", () => {
    expect(splitPartialSlots(undefined, 3)).toEqual(["", "", ""]);
  });
});

describe("updatePartialSlot", () => {
  it("replaces one slot and keeps the others positional", () => {
    const next = updatePartialSlot({ A: "8.50,,DNF" }, "A", 1, "9.10", 5);
    expect(next).toEqual({ A: "8.50,9.10,DNF" });
  });

  it("turns comma decimals into dots so slots do not shift", () => {
    const next = updatePartialSlot({}, "A", 0, "8,45", 5);
    expect(next).toEqual({ A: "8.45" });
  });

  it("removes the competitor when every slot is cleared", () => {
    const next = updatePartialSlot({ A: "8.50" }, "A", 0, "", 5);
    expect(next).toEqual({});
  });

  it("does not mutate the input record", () => {
    const stored = { A: "8.50" };
    updatePartialSlot(stored, "A", 1, "9.00", 5);
    expect(stored).toEqual({ A: "8.50" });
  });
});
