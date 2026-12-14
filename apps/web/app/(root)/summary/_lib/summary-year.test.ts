import { describe, expect, it } from "vitest";
import {
  canCompleteGoalYear,
  getDefaultSummaryYear,
  getEditableGoalYear,
  isGoalYearClosed,
  shouldShowSummaryGoalsBanner,
} from "./summary-year";

const at = (iso: string) => new Date(`${iso}T12:00:00Z`);

describe("getDefaultSummaryYear", () => {
  it("uses the current year once unlocked, otherwise the previous year", () => {
    expect(getDefaultSummaryYear(at("2026-12-19"), false)).toBe(2025);
    expect(getDefaultSummaryYear(at("2026-12-19"), true)).toBe(2026);
  });
});

describe("getEditableGoalYear", () => {
  it("opens next year's goals when the summary unlocks", () => {
    expect(getEditableGoalYear(at("2026-12-19"), false, false)).toBeNull();
    expect(getEditableGoalYear(at("2026-12-19"), false, true)).toBe(2027);
    expect(getEditableGoalYear(at("2026-12-31"), false, true)).toBe(2027);
  });

  it("keeps the current year's goals editable through January 10", () => {
    expect(getEditableGoalYear(at("2027-01-01"))).toBe(2027);
    expect(getEditableGoalYear(at("2027-01-10"))).toBe(2027);
    expect(getEditableGoalYear(at("2027-01-11"))).toBeNull();
    expect(getEditableGoalYear(at("2027-07-15"))).toBeNull();
  });

  it("opens next year's goals early for a preview", () => {
    expect(getEditableGoalYear(at("2026-11-10"), true, false)).toBe(2027);
    expect(getEditableGoalYear(at("2027-01-05"), true, false)).toBe(2027);
    expect(getEditableGoalYear(at("2027-01-15"), true, false)).toBe(2028);
  });
});

describe("shouldShowSummaryGoalsBanner", () => {
  it("shows from summary unlock through the January goals deadline", () => {
    expect(shouldShowSummaryGoalsBanner(at("2026-12-19"), false)).toBe(false);
    expect(shouldShowSummaryGoalsBanner(at("2026-12-19"), true)).toBe(true);
    expect(shouldShowSummaryGoalsBanner(at("2027-01-10"), false)).toBe(true);
    expect(shouldShowSummaryGoalsBanner(at("2027-01-11"), false)).toBe(false);
  });
});

describe("isGoalYearClosed", () => {
  it("closes a goal year once the next one starts", () => {
    expect(isGoalYearClosed(2027, at("2027-12-31"))).toBe(false);
    expect(isGoalYearClosed(2027, at("2028-01-01"))).toBe(true);
  });
});

describe("canCompleteGoalYear", () => {
  it("allows the current year and the previous one through January 10", () => {
    expect(canCompleteGoalYear(2027, at("2027-06-01"))).toBe(true);
    expect(canCompleteGoalYear(2027, at("2028-01-10"))).toBe(true);
    expect(canCompleteGoalYear(2027, at("2028-01-11"))).toBe(false);
    expect(canCompleteGoalYear(2028, at("2027-12-25"))).toBe(false);
  });
});
