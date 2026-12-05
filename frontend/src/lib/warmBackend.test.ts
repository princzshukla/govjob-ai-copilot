import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { healthUrl, resetWarmBackend, warmBackend } from "./warmBackend";

describe("healthUrl", () => {
  it("maps the same-origin API base to /health", () => {
    expect(healthUrl("/api/v1")).toBe("/health");
    expect(healthUrl("/api/v1/")).toBe("/health");
  });

  it("derives /health from a direct backend base (local dev)", () => {
    expect(healthUrl("http://localhost:8000/api/v1")).toBe(
      "http://localhost:8000/health",
    );
  });
});

describe("warmBackend", () => {
  beforeEach(() => {
    resetWarmBackend();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("pings /health once and dedupes repeat calls", async () => {
    const fetchMock = vi.fn(async (..._args: unknown[]) => ({ ok: true }));
    vi.stubGlobal("fetch", fetchMock);

    await Promise.all([warmBackend(), warmBackend()]);
    await warmBackend();

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0]?.[0]).toContain("/health");
    expect(fetchMock.mock.calls[0]?.[1]).toEqual({ cache: "no-store" });
  });

  it("swallows fetch failures (warm-up is fire-and-forget)", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new Error("network down");
      }),
    );

    await expect(warmBackend()).resolves.toBeUndefined();
  });
});
