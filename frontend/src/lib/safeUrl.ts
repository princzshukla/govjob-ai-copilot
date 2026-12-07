/**
 * Backend/scrape data is untrusted: React does not sanitize URL schemes in
 * href, so a poisoned `javascript:` value would execute in our origin.
 * Allow absolute http(s) only and return undefined for everything else, which
 * makes React omit the href attribute entirely.
 *
 * Relative values are rejected, never resolved: a scraped `/cdn-cgi/...`
 * e-mail-protection link resolved against our own origin (or `localhost`
 * during prerender) produced a broken Apply button on the live site.
 * Localhost hosts are rejected for the same reason.
 */
const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "::1", "[::1]"]);

export function safeUrl(value: string | null | undefined): string | undefined {
  if (!value || !value.trim()) return undefined;
  try {
    const url = new URL(value.trim());
    if (url.protocol !== "https:" && url.protocol !== "http:") return undefined;
    const host = url.hostname.toLowerCase();
    if (LOCAL_HOSTS.has(host) || host.endsWith(".localhost")) return undefined;
    if (url.pathname.startsWith("/cdn-cgi/")) return undefined;
    return url.href;
  } catch {
    return undefined;
  }
}
