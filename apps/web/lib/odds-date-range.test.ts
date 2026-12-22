import { describe, expect, it } from "vitest";
import {
  dateFromQueryValue,
  dateRangeBounds,
  parseDateParam,
  toDateParam,
} from "@/lib/odds-date-range";

describe("parseDateParam", () => {
  it("accepts real YYYY-MM-DD dates", () => {
    expect(parseDateParam("2024-02-29")).toBe("2024-02-29");
  });

  it("rejects malformed or impossible dates", () => {
    expect(parseDateParam(null)).toBeUndefined();
    expect(parseDateParam("")).toBeUndefined();
    expect(parseDateParam("2024/02/29")).toBeUndefined();
    expect(parseDateParam("2026-02-30")).toBeUndefined();
    expect(parseDateParam("2026-13-01")).toBeUndefined();
  });
});

describe("toDateParam", () => {
  it("formats the local calendar day", () => {
    expect(toDateParam(new Date(2026, 0, 5, 23, 30))).toBe("2026-01-05");
  });
});

describe("dateFromQueryValue", () => {
  it("passes through YYYY-MM-DD values", () => {
    expect(dateFromQueryValue("2025-06-01")).toBe("2025-06-01");
  });

  it("converts an ISO timestamp from DateRangePicker to the local day", () => {
    const local = new Date(2025, 5, 10, 12, 0);
    expect(dateFromQueryValue(local.toISOString())).toBe("2025-06-10");
  });

  it("returns undefined for empty or invalid values", () => {
    expect(dateFromQueryValue(null)).toBeUndefined();
    expect(dateFromQueryValue("not-a-date")).toBeUndefined();
  });
});

describe("dateRangeBounds", () => {
  it("returns inclusive UTC day bounds", () => {
    const { start, end } = dateRangeBounds({
      startDate: "2025-01-01",
      endDate: "2025-01-31",
    });
    expect(start?.toISOString()).toBe("2025-01-01T00:00:00.000Z");
    expect(end?.toISOString()).toBe("2025-01-31T23:59:59.999Z");
  });

  it("leaves an open side undefined", () => {
    const { start, end } = dateRangeBounds({ endDate: "2025-01-31" });
    expect(start).toBeUndefined();
    expect(end?.toISOString()).toBe("2025-01-31T23:59:59.999Z");
  });

  it("swaps an inverted range", () => {
    const { start, end } = dateRangeBounds({
      startDate: "2025-03-01",
      endDate: "2025-02-01",
    });
    expect(start?.toISOString()).toBe("2025-02-01T00:00:00.000Z");
    expect(end?.toISOString()).toBe("2025-03-01T23:59:59.999Z");
  });
});
