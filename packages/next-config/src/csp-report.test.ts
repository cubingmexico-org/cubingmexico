import { afterEach, describe, expect, it, vi } from "vitest";
import {
  blockedUriFromCspReport,
  createCspReportHandler,
  effectiveDirectiveFromCspReport,
  isGoogleTranslateCspUri,
  isIgnoredCspReport,
} from "./csp-report.mjs";

describe("isGoogleTranslateCspUri", () => {
  it("matches Translate asset and widget URLs", () => {
    expect(
      isGoogleTranslateCspUri(
        "https://www.gstatic.com/_/translate_http/_/ss/k=translate_http.tr.example/m=el_main_css",
      ),
    ).toBe(true);
    expect(
      isGoogleTranslateCspUri(
        "https://translate.google.com/translate_a/element.js",
      ),
    ).toBe(true);
  });

  it("ignores unrelated blocked URIs", () => {
    expect(
      isGoogleTranslateCspUri(
        "https://www.gstatic.com/images/branding/foo.png",
      ),
    ).toBe(false);
    expect(isGoogleTranslateCspUri("https://example.com")).toBe(false);
  });
});

describe("blockedUriFromCspReport", () => {
  it("reads the nested csp-report payload", () => {
    expect(
      blockedUriFromCspReport({
        "csp-report": {
          "blocked-uri": "https://www.gstatic.com/_/translate_http/x",
        },
      }),
    ).toBe("https://www.gstatic.com/_/translate_http/x");
  });

  it("reads Reporting API entries", () => {
    expect(
      blockedUriFromCspReport([
        { type: "csp-violation", body: { blockedURL: "https://x.test/a" } },
      ]),
    ).toBe("https://x.test/a");
  });
});

describe("effectiveDirectiveFromCspReport", () => {
  it("falls back to the first token of violated-directive", () => {
    expect(
      effectiveDirectiveFromCspReport({
        "csp-report": { "violated-directive": "frame-ancestors 'none'" },
      }),
    ).toBe("frame-ancestors");
  });
});

describe("isIgnoredCspReport", () => {
  it("ignores frame-ancestors violations", () => {
    expect(
      isIgnoredCspReport({
        "csp-report": {
          "blocked-uri": "https://certificados.cubingmexico.net/",
          "effective-directive": "frame-ancestors",
        },
      }),
    ).toBe(true);
    expect(
      isIgnoredCspReport([
        {
          type: "csp-violation",
          body: { effectiveDirective: "frame-ancestors" },
        },
      ]),
    ).toBe(true);
  });

  it("keeps other violations", () => {
    expect(
      isIgnoredCspReport({
        "csp-report": {
          "blocked-uri": "https://evil.test/x.js",
          "effective-directive": "script-src-elem",
        },
      }),
    ).toBe(false);
  });
});

describe("createCspReportHandler", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  const post = (body: unknown) =>
    createCspReportHandler()(
      new Request("https://app.test/api/csp-report", {
        method: "POST",
        headers: { "content-type": "application/csp-report" },
        body: JSON.stringify(body),
      }),
    );

  it("forwards kept reports to Sentry and drops ignored ones", async () => {
    vi.stubEnv(
      "NEXT_PUBLIC_SENTRY_DSN",
      "https://key@o1.ingest.us.sentry.io/2",
    );
    const fetchMock = vi.fn().mockResolvedValue(new Response(null));
    vi.stubGlobal("fetch", fetchMock);

    await post({ "csp-report": { "effective-directive": "frame-ancestors" } });
    expect(fetchMock).not.toHaveBeenCalled();

    const response = await post({
      "csp-report": { "effective-directive": "script-src-elem" },
    });
    expect(response.status).toBe(204);
    expect(fetchMock).toHaveBeenCalledOnce();
    expect(fetchMock.mock.calls[0]?.[0]).toContain("/api/2/security/");
  });
});
