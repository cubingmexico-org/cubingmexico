import { describe, expect, it } from "vitest";
import { personIsRegisteredCompeting } from "./upcoming-registration";

describe("personIsRegisteredCompeting", () => {
  it("matches accepted competing registrations by WCA ID", () => {
    expect(
      personIsRegisteredCompeting(
        [
          {
            wcaId: "2015TEST01",
            registration: { status: "accepted", isCompeting: true },
          },
        ],
        "2015TEST01",
      ),
    ).toBe(true);
  });

  it("rejects non-competing or pending registrations", () => {
    expect(
      personIsRegisteredCompeting(
        [
          {
            wcaId: "2015TEST01",
            registration: { status: "accepted", isCompeting: false },
          },
        ],
        "2015TEST01",
      ),
    ).toBe(false);
    expect(
      personIsRegisteredCompeting(
        [
          {
            wcaId: "2015TEST01",
            registration: { status: "pending", isCompeting: true },
          },
        ],
        "2015TEST01",
      ),
    ).toBe(false);
  });
});
