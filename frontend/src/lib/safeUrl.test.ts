import { describe, expect, it } from "vitest";
import { safeUrl } from "./safeUrl";

describe("safeUrl", () => {
  it("keeps http(s) URLs", () => {
    expect(safeUrl("https://ssc.gov.in/notice.pdf")).toBe("https://ssc.gov.in/notice.pdf");
    expect(safeUrl("http://example.com/apply")).toBe("http://example.com/apply");
  });

  it("rejects executable and non-http schemes", () => {
    expect(safeUrl("javascript:alert(1)")).toBeUndefined();
    expect(safeUrl("JaVaScRiPt:alert(1)")).toBeUndefined();
    expect(safeUrl("data:text/html,<script>alert(1)</script>")).toBeUndefined();
    expect(safeUrl("file:///etc/passwd")).toBeUndefined();
    expect(safeUrl("tel:123")).toBeUndefined();
  });

  it("rejects relative values instead of resolving them against our origin", () => {
    // Regression: scraped /cdn-cgi/ e-mail links rendered as
    // http://localhost/cdn-cgi/... during prerender and as broken
    // same-origin Apply buttons in the browser.
    expect(safeUrl("/cdn-cgi/l/email-protection#0d6c6960")).toBeUndefined();
    expect(safeUrl("cdn-cgi/l/email-protection#0d6c6960")).toBeUndefined();
    expect(safeUrl("/apply")).toBeUndefined();
    expect(safeUrl("//evil.example/apply")).toBeUndefined();
  });

  it("rejects localhost hosts and /cdn-cgi/ paths even when absolute", () => {
    expect(safeUrl("http://localhost/cdn-cgi/l/email-protection#abc")).toBeUndefined();
    expect(safeUrl("http://localhost:5173/apply")).toBeUndefined();
    expect(safeUrl("https://rozgarboard.in/cdn-cgi/l/email-protection#abc")).toBeUndefined();
  });

  it("rejects empty and malformed values", () => {
    expect(safeUrl(null)).toBeUndefined();
    expect(safeUrl(undefined)).toBeUndefined();
    expect(safeUrl("   ")).toBeUndefined();
    expect(safeUrl("http://[::1")).toBeUndefined();
  });
});
