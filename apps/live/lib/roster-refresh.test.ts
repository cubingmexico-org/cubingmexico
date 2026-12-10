import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@workspace/shared/report-error", () => ({ reportError: vi.fn() }));

import { refreshStatesAfterRosterChange } from "./roster-refresh";

const fetchMock = vi.fn();

describe("refreshStatesAfterRosterChange", () => {
  beforeEach(() => {
    vi.stubGlobal("fetch", fetchMock);
    vi.stubEnv("CRON_SECRET", "secret");
    vi.stubEnv("NEXT_PUBLIC_WEB_URL", "");
    fetchMock.mockReset();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("is not ok without a shared secret", async () => {
    vi.stubEnv("CRON_SECRET", "");
    expect(
      await refreshStatesAfterRosterChange({
        stateIds: ["JAL"],
        personIds: ["2016TORO03"],
      }),
    ).toEqual({ ok: false });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("calls the web app with the bearer secret", async () => {
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify({ success: true, ok: true })),
    );
    const result = await refreshStatesAfterRosterChange({
      stateIds: ["JAL", null],
      personIds: ["2016TORO03"],
    });
    expect(result).toEqual({ ok: true });
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("https://www.cubingmexico.net/api/roster-refresh");
    expect((init.headers as Record<string, string>).Authorization).toBe(
      "Bearer secret",
    );
    expect(JSON.parse(init.body as string)).toEqual({
      stateIds: ["JAL"],
      personIds: ["2016TORO03"],
    });
  });

  it("is not ok when the web app fails or is unreachable", async () => {
    fetchMock.mockResolvedValueOnce(new Response("nope", { status: 500 }));
    expect(
      await refreshStatesAfterRosterChange({
        stateIds: ["JAL"],
        personIds: [],
      }),
    ).toEqual({ ok: false });
    fetchMock.mockRejectedValueOnce(new Error("network"));
    expect(
      await refreshStatesAfterRosterChange({
        stateIds: ["JAL"],
        personIds: [],
      }),
    ).toEqual({ ok: false });
  });
});
