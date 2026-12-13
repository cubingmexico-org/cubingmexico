import { describe, expect, it } from "vitest";
import {
  analyzeAttempts,
  computeAverage,
  computePossibleAverages,
  computeTargetNeed,
  DNF,
  formatAverageValue,
  formatTargetNeed,
  parseAttemptDigits,
} from "@/lib/possible-average";

describe("parseAttemptDigits", () => {
  it("parses digit-pad times and DNF", () => {
    expect(parseAttemptDigits("1000", false)).toBe(1000);
    expect(parseAttemptDigits("", false)).toBeNull();
    expect(parseAttemptDigits("99999", false)).toBe("invalid");
    expect(parseAttemptDigits("", true)).toBe(DNF);
    expect(parseAttemptDigits("1000", true)).toBe(DNF);
  });
});

describe("computePossibleAverages ao5", () => {
  it("computes BPA and WPA from four finite times", () => {
    // 8.00, 9.00, 10.00, 12.00 → BPA (8+9+10)/3 = 9.00, WPA (9+10+12)/3 = 10.33…
    const result = computePossibleAverages([800, 900, 1000, 1200], "ao5");
    expect(result).toEqual({
      status: "possible",
      bpa: (800 + 900 + 1000) / 3,
      wpa: (900 + 1000 + 1200) / 3,
    });
  });

  it("returns incomplete with fewer than four solves", () => {
    expect(computePossibleAverages([800, 900, 1000], "ao5")).toEqual({
      status: "incomplete",
    });
  });

  it("DNFs WPA with one DNF among four; BPA uses the three times", () => {
    const result = computePossibleAverages([800, 900, 1000, DNF], "ao5");
    expect(result).toEqual({
      status: "possible",
      bpa: (800 + 900 + 1000) / 3,
      wpa: DNF,
    });
  });

  it("DNFs BPA and WPA with two DNFs among four", () => {
    const result = computePossibleAverages([800, 900, DNF, DNF], "ao5");
    expect(result).toEqual({
      status: "possible",
      bpa: DNF,
      wpa: DNF,
    });
  });
});

describe("computePossibleAverages mo3", () => {
  it("uses (a+b)/3 as BPA and DNF as WPA", () => {
    const result = computePossibleAverages([900, 1200], "mo3");
    expect(result).toEqual({
      status: "possible",
      bpa: (900 + 1200) / 3,
      wpa: DNF,
    });
  });

  it("DNFs both when a prior solve is DNF", () => {
    expect(computePossibleAverages([900, DNF], "mo3")).toEqual({
      status: "possible",
      bpa: DNF,
      wpa: DNF,
    });
  });
});

describe("computeAverage", () => {
  it("trims best and worst for Ao5", () => {
    expect(computeAverage([800, 900, 1000, 1100, 2000], "ao5")).toBe(
      (900 + 1000 + 1100) / 3,
    );
  });

  it("DNFs Ao5 with two DNFs", () => {
    expect(computeAverage([800, 900, 1000, DNF, DNF], "ao5")).toBe(DNF);
  });

  it("means all three for Mo3", () => {
    expect(computeAverage([900, 1000, 1100], "mo3")).toBe(1000);
  });

  it("DNFs Mo3 with any DNF", () => {
    expect(computeAverage([900, 1000, DNF], "mo3")).toBe(DNF);
  });
});

describe("computeTargetNeed ao5", () => {
  const four = [800, 900, 1000, 1200];

  it("is idle without a target", () => {
    expect(computeTargetNeed(four, "ao5", null)).toEqual({ status: "idle" });
  });

  it("is impossible when target is better than BPA", () => {
    // BPA = 9.00 → target 8.00 impossible
    expect(computeTargetNeed(four, "ao5", 800)).toEqual({
      status: "impossible",
    });
  });

  it("is guaranteed when target is at least WPA", () => {
    // WPA = 10.33… → target 11.00 guaranteed
    expect(computeTargetNeed(four, "ao5", 1100)).toEqual({
      status: "guaranteed",
    });
  });

  it("returns required last solve ≤ 3T − b − c", () => {
    // sorted 8,9,10,12; need ≤ 3*9.50 − 9 − 10 = 28.50 − 19 = 9.50 → 950
    expect(computeTargetNeed(four, "ao5", 950)).toEqual({
      status: "need",
      maxCentiseconds: 3 * 950 - 900 - 1000,
    });
  });

  it("handles one prior DNF", () => {
    const withDnf = [800, 900, 1000, DNF];
    // BPA = 9.00; need ≤ 3*9.50 − 9 − 10 = 950
    expect(computeTargetNeed(withDnf, "ao5", 950)).toEqual({
      status: "need",
      maxCentiseconds: 3 * 950 - 900 - 1000,
    });
  });
});

describe("computeTargetNeed mo3", () => {
  it("returns 3T − a − b", () => {
    expect(computeTargetNeed([900, 1200], "mo3", 1000)).toEqual({
      status: "need",
      maxCentiseconds: 3 * 1000 - 900 - 1200,
    });
  });

  it("is impossible when a prior solve is DNF", () => {
    expect(computeTargetNeed([900, DNF], "mo3", 1000)).toEqual({
      status: "impossible",
    });
  });
});

describe("analyzeAttempts", () => {
  it("reports possible averages after four Ao5 solves", () => {
    const { possible } = analyzeAttempts(
      [
        { digits: "800", dnf: false },
        { digits: "900", dnf: false },
        { digits: "1000", dnf: false },
        { digits: "1200", dnf: false },
        { digits: "", dnf: false },
      ],
      "ao5",
    );
    expect(possible.status).toBe("possible");
  });

  it("reports complete average when all five filled", () => {
    const { possible, completeAverage } = analyzeAttempts(
      [
        { digits: "800", dnf: false },
        { digits: "900", dnf: false },
        { digits: "1000", dnf: false },
        { digits: "1100", dnf: false },
        { digits: "2000", dnf: false },
      ],
      "ao5",
    );
    expect(possible.status).toBe("complete");
    expect(completeAverage).toBe((900 + 1000 + 1100) / 3);
  });

  it("flags invalid digit input", () => {
    const { parseStatus, possible } = analyzeAttempts(
      [
        { digits: "99999", dnf: false },
        { digits: "", dnf: false },
        { digits: "", dnf: false },
        { digits: "", dnf: false },
        { digits: "", dnf: false },
      ],
      "ao5",
    );
    expect(parseStatus).toBe("invalid");
    expect(possible.status).toBe("invalid");
  });
});

describe("format helpers", () => {
  it("formats averages and needs in Spanish labels", () => {
    expect(formatAverageValue(null)).toBe("--.--");
    expect(formatAverageValue(DNF)).toBe("DNF");
    expect(formatAverageValue(1000)).toBe("10.00");
    expect(formatTargetNeed({ status: "impossible" })).toBe("Imposible");
    expect(formatTargetNeed({ status: "guaranteed" })).toBe("Garantizado");
    expect(formatTargetNeed({ status: "need", maxCentiseconds: 950 })).toBe(
      "≤ 9.50",
    );
  });
});
