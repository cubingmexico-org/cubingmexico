import { describe, expect, it } from "vitest";
import {
  computeAverage,
  computePossibleAverages,
  DNF,
  forecastFromLiveAttempts,
  formatKindFromRoundFormat,
} from "./possible-average";

describe("computePossibleAverages ao5", () => {
  it("computes BPA and WPA from four finite times", () => {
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
});

describe("computeAverage", () => {
  it("trims best and worst for Ao5", () => {
    expect(computeAverage([800, 900, 1000, 1100, 2000], "ao5")).toBe(
      (900 + 1000 + 1100) / 3,
    );
  });
});

describe("forecastFromLiveAttempts", () => {
  it("returns blank until four Ao5 attempts", () => {
    expect(
      forecastFromLiveAttempts(
        [
          { attempt_number: 1, value: 800 },
          { attempt_number: 2, value: 900 },
        ],
        "ao5",
      ),
    ).toEqual({ bpa: null, wpa: null });
  });

  it("computes BPA/WPA with four Ao5 attempts", () => {
    expect(
      forecastFromLiveAttempts(
        [
          { attempt_number: 1, value: 800 },
          { attempt_number: 2, value: 900 },
          { attempt_number: 3, value: 1000 },
          { attempt_number: 4, value: 1200 },
        ],
        "ao5",
      ),
    ).toEqual({
      bpa: Math.round((800 + 900 + 1000) / 3),
      wpa: Math.round((900 + 1000 + 1200) / 3),
    });
  });

  it("returns blank when Ao5 is complete", () => {
    expect(
      forecastFromLiveAttempts(
        [
          { attempt_number: 1, value: 800 },
          { attempt_number: 2, value: 900 },
          { attempt_number: 3, value: 1000 },
          { attempt_number: 4, value: 1100 },
          { attempt_number: 5, value: 1200 },
        ],
        "ao5",
      ),
    ).toEqual({ bpa: null, wpa: null });
  });

  it("maps DNF attempts to live -1", () => {
    expect(
      forecastFromLiveAttempts(
        [
          { attempt_number: 1, value: 800 },
          { attempt_number: 2, value: 900 },
          { attempt_number: 3, value: 1000 },
          { attempt_number: 4, value: -1 },
        ],
        "ao5",
      ),
    ).toEqual({
      bpa: Math.round((800 + 900 + 1000) / 3),
      wpa: -1,
    });
  });
});

describe("formatKindFromRoundFormat", () => {
  it("maps a/m formats", () => {
    expect(formatKindFromRoundFormat("a")).toBe("ao5");
    expect(formatKindFromRoundFormat("m")).toBe("mo3");
    expect(formatKindFromRoundFormat("3")).toBeNull();
  });
});

describe("DNF sentinel", () => {
  it("is infinity", () => {
    expect(DNF).toBe(Number.POSITIVE_INFINITY);
  });
});
