/**
 * Shared route-manifest helpers for prerender.mjs and sitemap.mjs.
 * Pure functions — no filesystem or network access.
 */

/** Calendar date in IST as YYYY-MM-DD. */
export function todayIST(now = new Date()) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

/** Normalise a public pathname: leading slash, no trailing slash (except "/"). */
export function normalisePath(path) {
  if (typeof path !== "string") return null;
  let p = path.trim();
  if (!p) return null;
  if (!p.startsWith("/")) p = `/${p}`;
  p = p.replace(/\/{2,}/g, "/");
  if (p.length > 1) p = p.replace(/\/+$/, "");
  return p || "/";
}

/** Validate a date-ish value and return its YYYY-MM-DD calendar date, or null. */
export function toIsoDate(value) {
  if (typeof value !== "string") return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})(?:$|[T\s])/.exec(value.trim());
  if (!match) return null;
  const [, y, m, d] = match;
  const year = Number(y);
  const month = Number(m);
  const day = Number(d);
  const dt = new Date(Date.UTC(year, month - 1, day));
  if (
    dt.getUTCFullYear() !== year ||
    dt.getUTCMonth() !== month - 1 ||
    dt.getUTCDate() !== day
  ) {
    return null;
  }
  return `${y}-${m}-${d}`;
}

/**
 * Guard sitemap lastmod: valid YYYY-MM-DD and never in the future.
 * Invalid/missing dates fall back to `fallback` (typically today IST).
 */
export function guardLastmod(value, fallback) {
  const fb = toIsoDate(fallback) ?? todayIST();
  const candidate = toIsoDate(value);
  if (!candidate) return fb;
  return candidate > fb ? fb : candidate;
}

/** Remove duplicate routes by normalised path, keeping the first occurrence. */
export function dedupeRoutes(routes) {
  if (!Array.isArray(routes)) return [];
  const seen = new Set();
  const out = [];
  for (const route of routes) {
    if (!route || typeof route !== "object") continue;
    const path = normalisePath(route.path);
    if (!path || seen.has(path)) continue;
    seen.add(path);
    out.push({ ...route, path });
  }
  return out;
}

export function escapeXml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

const isNoindex = (route) =>
  Boolean(route.noindex) || /noindex/i.test(String(route.robots ?? ""));

/**
 * Build sitemap.xml from a route manifest.
 *
 * - dedupes routes by path
 * - excludes noindex routes and 404
 * - guards lastmod (valid date, clamped to today)
 * - keeps closed job pages (closed cycles are still HTTP 200, indexable pages)
 */
export function buildSitemapXml(site, routes, today = todayIST()) {
  const base = String(site ?? "").replace(/\/+$/, "");
  const unique = dedupeRoutes(routes).filter(
    (route) => !isNoindex(route) && route.path !== "/404" && route.path !== "/404.html",
  );
  const entries = unique.map((route) => {
    const loc = base + (route.path === "/" ? "/" : route.path);
    const lastmod = guardLastmod(route.lastmod, today);
    return [
      "  <url>",
      `    <loc>${escapeXml(loc)}</loc>`,
      `    <lastmod>${escapeXml(lastmod)}</lastmod>`,
      "  </url>",
    ].join("\n");
  });
  return {
    count: unique.length,
    xml: [
      '<?xml version="1.0" encoding="UTF-8"?>',
      '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
      ...entries,
      "</urlset>",
      "",
    ].join("\n"),
  };
}
