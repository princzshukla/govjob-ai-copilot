import { describe, expect, it } from "vitest";
import {
  buildSitemapXml,
  dedupeRoutes,
  guardLastmod,
  normalisePath,
} from "./route-utils.mjs";

const TODAY = "2026-12-21";

describe("route manifest helpers", () => {
  it("normalises paths before deduping", () => {
    expect(normalisePath("jobs//foo/")).toBe("/jobs/foo");
    expect(normalisePath("/")).toBe("/");
    const routes = dedupeRoutes([
      { path: "/jobs/a", lastmod: "2026-12-01" },
      { path: "jobs/a/", lastmod: "2026-12-02" },
      { path: "/jobs/b" },
    ]);
    expect(routes.map((r) => r.path)).toEqual(["/jobs/a", "/jobs/b"]);
    expect(routes[0].lastmod).toBe("2026-12-01");
  });

  it("guards lastmod against invalid and future dates", () => {
    expect(guardLastmod("2026-12-01", TODAY)).toBe("2026-12-01");
    expect(guardLastmod("2026-02-30", TODAY)).toBe(TODAY);
    expect(guardLastmod("", TODAY)).toBe(TODAY);
    expect(guardLastmod("2027-01-01", TODAY)).toBe(TODAY);
    expect(guardLastmod("2026-12-07T10:00:00Z", TODAY)).toBe("2026-12-07");
  });

  it("builds a deduped sitemap excluding noindex and 404, keeping closed job pages", () => {
    const routes = [
      { path: "/", lastmod: "2026-12-01" },
      { path: "/", lastmod: "2026-12-02" },
      { path: "/roadmap", lastmod: "2026-12-01", noindex: true },
      { path: "/verify-email", lastmod: "2026-12-01", robots: "noindex, nofollow" },
      { path: "/404", lastmod: "2026-12-01" },
      { path: "/jobs/closed-cycle-2026", lastmod: "2026-12-20" },
      { path: "/jobs/closed-cycle-2026/", lastmod: "2026-12-19" },
      { path: "/jobs/bad-date", lastmod: "not-a-date" },
      { path: "/jobs/future-date", lastmod: "2099-01-01" },
    ];
    const { xml, count } = buildSitemapXml("https://www.rozgarboard.in/", routes, TODAY);
    const locs = [...xml.matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => m[1]);
    expect(count).toBe(4);
    expect(locs).toEqual([
      "https://www.rozgarboard.in/",
      "https://www.rozgarboard.in/jobs/closed-cycle-2026",
      "https://www.rozgarboard.in/jobs/bad-date",
      "https://www.rozgarboard.in/jobs/future-date",
    ]);
    expect(xml).toContain("<lastmod>2026-12-01</lastmod>");
    expect(xml).toContain("<lastmod>2026-12-20</lastmod>");
    expect(xml).toContain("<lastmod>2026-12-21</lastmod>");
    expect(xml).not.toContain("2099-01-01");
    expect(xml).not.toContain("/roadmap");
    expect(xml).not.toContain("/verify-email");
    expect(xml).not.toContain("/404");
  });
});
