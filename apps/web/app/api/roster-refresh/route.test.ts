import { beforeEach, describe, expect, it, vi } from "vitest";

const hasCronAuth = vi.hoisted(() => vi.fn());
const refreshStatesAfterRosterChange = vi.hoisted(() => vi.fn());

vi.mock("@/lib/cron-auth", () => ({ hasCronAuth }));
vi.mock("@/lib/roster-refresh", () => ({ refreshStatesAfterRosterChange }));

import { POST } from "./route";

function post(body: unknown): Request {
  return new Request("http://localhost/api/roster-refresh", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("POST /api/roster-refresh", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    hasCronAuth.mockReturnValue(true);
    refreshStatesAfterRosterChange.mockResolvedValue({ ok: true });
  });

  it("rejects requests without the cron secret", async () => {
    hasCronAuth.mockReturnValue(false);
    const res = await POST(
      post({ stateIds: ["JAL"], personIds: ["2016TORO03"] }),
    );
    expect(res.status).toBe(401);
    expect(refreshStatesAfterRosterChange).not.toHaveBeenCalled();
  });

  it("rejects an invalid state id", async () => {
    const res = await POST(
      post({ stateIds: ["NOPE-NOT-A-STATE"], personIds: [] }),
    );
    expect(res.status).toBe(400);
    expect(refreshStatesAfterRosterChange).not.toHaveBeenCalled();
  });

  it("refreshes the given states and reports the outcome", async () => {
    refreshStatesAfterRosterChange.mockResolvedValue({ ok: false });
    const res = await POST(
      post({ stateIds: ["JAL"], personIds: ["2016TORO03"] }),
    );
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ success: true, ok: false });
    expect(refreshStatesAfterRosterChange).toHaveBeenCalledWith({
      stateIds: ["JAL"],
      personIds: ["2016TORO03"],
    });
  });
});
