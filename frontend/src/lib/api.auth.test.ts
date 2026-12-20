import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  ApiError,
  confirmEmailCode,
  getExams,
  getMyRoadmap,
  login,
  resendEmailCode,
  setEmailVerificationHandler,
  setUnauthorizedHandler,
} from "./api";

const jsonResponse = (body: unknown, status: number) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });

describe("global 401 handling", () => {
  beforeEach(() => {
    vi.unstubAllGlobals();
    setUnauthorizedHandler(null);
    setEmailVerificationHandler(null);
  });

  it("keeps the session when a stray 401 is contradicted by /auth/me", async () => {
    const handler = vi.fn();
    setUnauthorizedHandler(handler);
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse({ detail: "Not authenticated" }, 401))
      .mockResolvedValueOnce(jsonResponse({ email: "u@example.com" }, 200));
    vi.stubGlobal("fetch", fetchMock);

    await expect(getExams()).rejects.toThrow(/Not authenticated/);
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(String(fetchMock.mock.calls[1][0])).toContain("/auth/me");
    expect(handler).not.toHaveBeenCalled();
  });

  it("clears the session when /auth/me also returns 401", async () => {
    const handler = vi.fn();
    setUnauthorizedHandler(handler);
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(jsonResponse({ detail: "Not authenticated" }, 401)));

    await expect(getExams()).rejects.toThrow(/Not authenticated/);
    await vi.waitFor(() => expect(handler).toHaveBeenCalledTimes(1));
  });

  it("does not clear the session on a failed login (bad credentials)", async () => {
    const handler = vi.fn();
    setUnauthorizedHandler(handler);
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse({ detail: "Invalid email or password" }, 401))
      .mockResolvedValueOnce(jsonResponse({ email: "u@example.com" }, 200));
    vi.stubGlobal("fetch", fetchMock);

    await expect(login("u@example.com", "wrong")).rejects.toThrow(
      /Invalid email or password/,
    );
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(handler).not.toHaveBeenCalled();
  });
});

describe("email verification handling", () => {
  beforeEach(() => {
    vi.unstubAllGlobals();
    setUnauthorizedHandler(null);
    setEmailVerificationHandler(null);
  });

  it("invokes the handler and throws ApiError on 403 email_not_verified", async () => {
    const handler = vi.fn();
    setEmailVerificationHandler(handler);
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        jsonResponse(
          { code: "email_not_verified", detail: "Please verify your email to continue." },
          403,
        ),
      ),
    );

    const err = await getExams().catch((e: unknown) => e);

    expect(handler).toHaveBeenCalledTimes(1);
    expect(err).toBeInstanceOf(ApiError);
    expect((err as ApiError).name).toBe("ApiError");
    expect((err as ApiError).status).toBe(403);
    expect((err as ApiError).code).toBe("email_not_verified");
    expect((err as ApiError).message).toBe("Please verify your email to continue.");
  });

  it("handles 403 email_not_verified in getMyRoadmap", async () => {
    const handler = vi.fn();
    setEmailVerificationHandler(handler);
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        jsonResponse(
          { code: "email_not_verified", detail: "Please verify your email to continue." },
          403,
        ),
      ),
    );

    const err = await getMyRoadmap("ssc-cgl").catch((e: unknown) => e);

    expect(handler).toHaveBeenCalledTimes(1);
    expect(err).toBeInstanceOf(ApiError);
    expect((err as ApiError).status).toBe(403);
    expect((err as ApiError).code).toBe("email_not_verified");
    expect((err as ApiError).message).toBe("Please verify your email to continue.");
  });

  it("keeps the generic roadmap error for other 403 codes", async () => {
    const handler = vi.fn();
    setEmailVerificationHandler(handler);
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(jsonResponse({ code: "forbidden", detail: "Nope" }, 403)),
    );

    await expect(getMyRoadmap("ssc-cgl")).rejects.toThrow(
      /Could not load your roadmap \(HTTP 403\)/,
    );
    expect(handler).not.toHaveBeenCalled();
  });

  it("confirmEmailCode posts the code as JSON and returns the message", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(jsonResponse({ message: "Email verified" }, 200));
    vi.stubGlobal("fetch", fetchMock);

    const result = await confirmEmailCode("012345");

    expect(result).toEqual({ message: "Email verified" });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(String(url)).toContain("/auth/verify-email/confirm");
    expect(init.method).toBe("POST");
    expect(init.headers).toEqual({ "Content-Type": "application/json" });
    expect(JSON.parse(String(init.body))).toEqual({ code: "012345" });
  });

  it("resendEmailCode posts to the resend endpoint and resolves undefined on 204", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 204 }));
    vi.stubGlobal("fetch", fetchMock);

    await expect(resendEmailCode()).resolves.toBeUndefined();

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(String(url)).toContain("/auth/verify-email/resend");
    expect(init.method).toBe("POST");
  });

  it("throws ApiError with the detail message on resend 429", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            detail: "Please wait 45 seconds before requesting another code.",
          }),
          {
            status: 429,
            headers: {
              "Content-Type": "application/json",
              "Retry-After": "45",
            },
          },
        ),
      ),
    );

    const err = await resendEmailCode().catch((e: unknown) => e);

    expect(err).toBeInstanceOf(ApiError);
    expect((err as ApiError).status).toBe(429);
    expect((err as ApiError).message).toBe(
      "Please wait 45 seconds before requesting another code.",
    );
  });
});
