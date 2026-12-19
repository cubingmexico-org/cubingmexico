import { describe, expect, it } from "vitest";
import { hasSessionHint, SESSION_HINT_COOKIE } from "./session-hint";

describe("hasSessionHint", () => {
  it("is false with no cookies", () => {
    expect(hasSessionHint("")).toBe(false);
  });

  it("finds the hint among other cookies", () => {
    expect(hasSessionHint(`theme=dark; ${SESSION_HINT_COOKIE}=1; x=y`)).toBe(
      true,
    );
  });

  it("ignores a cleared hint", () => {
    expect(hasSessionHint(`${SESSION_HINT_COOKIE}=`)).toBe(false);
  });

  it("ignores cookies that only share the prefix", () => {
    expect(hasSessionHint(`x${SESSION_HINT_COOKIE}=1`)).toBe(false);
  });
});
