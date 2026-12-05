/**
 * Fire-and-forget wake-up ping for the Render free-tier backend.
 *
 * Landing page, job listings (pre-rendered/cached) and the photo resizer
 * never touch the backend, so they stay instant while Render sleeps.
 * The AI pages (Resume Matcher / Roadmap) call this on mount so the
 * container starts waking while the user is still picking their file
 * instead of staring at a spinner after clicking "parse".
 *
 * Same-origin in production: `/health` is rewritten to Render in
 * vercel.json, right next to the `/api/*` rewrite. In local dev the API
 * base points straight at the backend, so the health URL is derived
 * from it. Deduped per page load — Eligibility + Roadmap mounts share
 * one in-flight ping. Failures are swallowed: this is a warm-up hint,
 * never a user-facing error.
 */

let warming: Promise<void> | null = null;

export function healthUrl(
  apiBase: string = import.meta.env["VITE_GOVJOB_API_BASE"] ??
    import.meta.env["VITE_API_BASE_URL"] ??
    "/api/v1",
): string {
  const trimmed = apiBase.replace(/\/+$/, "");
  if (trimmed.endsWith("/api/v1")) {
    return `${trimmed.slice(0, -"/api/v1".length)}/health`;
  }
  return `${trimmed}/health`;
}

export function warmBackend(url: string = healthUrl()): Promise<void> {
  // Only ever called from client effects (never during SSR/prerender).
  if (typeof fetch === "undefined") return Promise.resolve();
  if (!warming) {
    warming = fetch(url, { cache: "no-store" })
      .then(() => undefined)
      .catch(() => undefined);
  }
  return warming;
}

/** Test helper: allow the next warmBackend() call to fetch again. */
export function resetWarmBackend(): void {
  warming = null;
}
