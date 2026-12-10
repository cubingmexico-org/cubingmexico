import { describe, expect, it } from "vitest";
import { kinchRatioClassName } from "./kinch-style";

describe("kinchRatioClassName", () => {
  it("is bold green for 100", () => {
    expect(kinchRatioClassName(100)).toContain("text-green-800");
    expect(kinchRatioClassName(100)).toContain("font-semibold");
    expect(kinchRatioClassName(99.9999999)).toContain("text-green-800");
  });

  it("is bold red for 0 or missing", () => {
    expect(kinchRatioClassName(0)).toContain("text-red-700");
    expect(kinchRatioClassName(0)).toContain("font-semibold");
    expect(kinchRatioClassName(undefined)).toContain("text-red-700");
  });

  it("is muted otherwise", () => {
    expect(kinchRatioClassName(57.3)).toBe("text-muted-foreground");
    expect(kinchRatioClassName(99.9)).toBe("text-muted-foreground");
  });
});
