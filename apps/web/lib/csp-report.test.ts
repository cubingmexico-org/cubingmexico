import { describe, expect, it } from "vitest";
import { blockedUriFromCspReport, isGoogleTranslateCspUri } from "./csp-report";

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
});
