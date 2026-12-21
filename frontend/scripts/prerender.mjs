/**
 * Build-time renderer for the static site.
 *
 * Reads the Vite client build (dist/index.html) as a template, renders each
 * public route with react-dom/server, injects per-page <head> and hydration
 * data, and writes one HTML file per route.
 */
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { dedupeRoutes, guardLastmod, todayIST } from "./lib/route-utils.mjs";

const ROOT = resolve(fileURLToPath(new URL("..", import.meta.url)));
const DIST = join(ROOT, "dist");
const SSR_ENTRY = join(ROOT, "dist-ssr", "entry-server.js");
// CI and Vercel previews have no backend on localhost. Default to the public
// production API so the build works with zero configuration; local setups can
// still override it with API_BASE_URL.
const API = process.env.API_BASE_URL || "https://govjob-ai-copilot.onrender.com/api/v1";
const SITE = process.env.SITE_URL || "https://www.rozgarboard.in";

const STATIC_ROUTES = [
  { path: "/", file: "index.html" },
  { path: "/admit-cards", file: "admit-cards/index.html" },
  { path: "/results", file: "results/index.html" },
  { path: "/answer-keys", file: "answer-keys/index.html" },
  { path: "/eligibility", file: "eligibility/index.html" },
  { path: "/roadmap", file: "roadmap/index.html" },
  { path: "/tools/photo-signature-resizer", file: "tools/photo-signature-resizer/index.html" },
  { path: "/privacy", file: "privacy/index.html" },
  { path: "/verify-email", file: "verify-email/index.html" },
  { path: "/404", file: "404.html" },
];

async function getJson(path) {
  let lastError;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      const res = await fetch(API + path, {
        headers: { "User-Agent": "RozgarBoard-Build/1.0" },
      });
      if (!res.ok) throw new Error(`HTTP ${res.status} for ${API + path}`);
      return await res.json();
    } catch (error) {
      lastError = error;
    }
  }
  throw lastError;
}

// Include closed cycles (`status=all`). Job detail URLs are permanent:
// dropping a page when its deadline passes turns indexed URLs into 404s.
// Closed pages are rendered with a "Closed cycle" notice and link back to
// open jobs, so they stay useful for candidates searching an old notice.
const [examsRes, cardsRes] = await Promise.all([
  getJson("/eligibility/exams?status=all"),
  getJson("/admit-cards"),
]);

// Tolerant on purpose: the lifecycle endpoint may not be deployed yet on the
// API the build reads from (frontend deploys before/without the backend it
// names). Missing endpoint = empty sections, never a failed build.
let lifecycleNotices = [];
try {
  const lifecycleRes = await getJson("/lifecycle-notices?status=all");
  lifecycleNotices = lifecycleRes.notices ?? [];
} catch (error) {
  console.warn(`lifecycle notices unavailable, prerendering empty sections: ${error.message}`);
}

const data = {
  exams: examsRes.exams ?? [],
  admitCards: cardsRes.admit_cards ?? [],
  lifecycleNotices,
};

const ssr = await import(pathToFileURL(SSR_ENTRY).href);
const {
  render,
  metaFor,
  headHtml,
  schemasFor,
  siteSchemas,
  faqSchema,
  breadcrumbSchema,
  webPageSchema,
  serialisePrerenderData,
  slugFor,
  jobFaqs,
  toolFaqs,
  HUBS,
  EXAM_PAGES,
  TOOL_HUBS,
} = ssr;

const detailRoutes = [];

for (const exam of data.exams) {
  const key = slugFor(exam.title, exam.id);
  detailRoutes.push({
    path: `/jobs/${key}`,
    file: `jobs/${key}/index.html`,
    kind: "exam",
    record: exam,
    title: `${exam.title} — Eligibility, Dates & Official PDF | RozgarBoard`,
    description: `Check eligibility, age limit, dates and the official notification for ${exam.title}.`,
    faqs: jobFaqs(exam),
    lastmod: exam.verified_on || exam.last_checked_at || exam.notification_date,
  });
}

for (const card of data.admitCards) {
  const key = slugFor(card.title, card.id);
  detailRoutes.push({
    path: `/admit-cards/${key}`,
    file: `admit-cards/${key}/index.html`,
    kind: "card",
    record: card,
    title: `${card.title} — Admit Card Link & Exam Date | RozgarBoard`,
    description: `Official admit card link and exam date for ${card.title}.`,
    faqs: [],
    lastmod: card.last_checked_at || card.notification_date,
  });
}

for (const notice of data.lifecycleNotices) {
  const section = notice.kind === "result" ? "results" : "answer-keys";
  const kindLabel = notice.kind === "result" ? "Result" : "Answer Key";
  const key = slugFor(notice.title, notice.id);
  detailRoutes.push({
    path: `/${section}/${key}`,
    file: `${section}/${key}/index.html`,
    kind: "lifecycle",
    record: notice,
    title: `${notice.title} — ${kindLabel} & Official Link | RozgarBoard`,
    description: `Official ${kindLabel.toLowerCase()} link and declared date for ${notice.title}.`,
    faqs: [],
    lastmod: notice.last_checked_at || notice.notification_date,
  });
}

const rawRoutes = [
  ...STATIC_ROUTES,
  ...HUBS.map((hub) => ({ path: hub.path, file: `${hub.path.slice(1)}/index.html` })),
  ...EXAM_PAGES.map((page) => ({ path: page.path, file: `${page.path.slice(1)}/index.html` })),
  ...TOOL_HUBS.map((hub) => ({ path: hub.path, file: `${hub.path.slice(1)}/index.html` })),
  ...detailRoutes,
];
const routes = dedupeRoutes(rawRoutes);
if (routes.length !== rawRoutes.length) {
  console.warn(`prerender: dropped ${rawRoutes.length - routes.length} duplicate route(s)`);
}
const template = await readFile(join(DIST, "index.html"), "utf8");
const manifest = [];
const today = todayIST();
const generatedAt = new Date().toISOString();

for (const route of routes) {
  // Detail pages only need their own record plus a few related links. Shipping
  // the whole feed into every one of them would bloat the static output.
  let pageData;
  if (route.kind === "exam") {
    pageData = {
      path: route.path,
      exam: route.record,
      lifecycleNotices: data.lifecycleNotices.filter((n) => n.exam_id === route.record.id),
      exams: data.exams
        .filter((e) => e.id !== route.record.id && e.organizing_body === route.record.organizing_body)
        .slice(0, 5),
    };
  } else if (route.kind === "lifecycle") {
    pageData = {
      path: route.path,
      lifecycleNotice: route.record,
      lifecycleNotices: data.lifecycleNotices
        .filter((n) => n.kind === route.record.kind && n.id !== route.record.id)
        .slice(0, 5),
      // Parent exam (when on file) powers the "full exam journey" link.
      exam: data.exams.find((e) => e.id === route.record.exam_id),
    };
  } else if (route.kind === "card") {
    pageData = {
      path: route.path,
      admitCard: route.record,
      admitCards: data.admitCards.filter((c) => c.id !== route.record.id).slice(0, 5),
    };
  } else {
    pageData = { ...data, path: route.path };
  }
  pageData = { ...pageData, generatedAt };
  const { html } = render(route.path, pageData);

  const meta = metaFor(route.path, route.kind ? {
    title: route.title,
    description: route.description,
    canonical: SITE + route.path,
  } : undefined);

  const schemas = [...siteSchemas(), webPageSchema(meta)];
  if (route.path !== "/") {
    schemas.push(breadcrumbSchema(route.path, meta.title.split(" | ")[0]));
  }
  const asTuples = (items) => items.map((item) => [item.question, item.answer]);
  if (route.faqs?.length) schemas.push(faqSchema(asTuples(route.faqs)));
  if (route.path === "/tools/photo-signature-resizer") schemas.push(faqSchema(asTuples(toolFaqs())));
  if (!route.kind) {
    // static routes keep the baseline schema set
    schemas.length = 0;
    schemas.push(...siteSchemas(), ...schemasFor(route.path, meta));
    if (route.path === "/tools/photo-signature-resizer") schemas.push(faqSchema(asTuples(toolFaqs())));
    const hub = HUBS.find((h) => h.path === route.path);
    if (hub) schemas.push(faqSchema(asTuples(hub.faqs)));
    const toolHub = TOOL_HUBS.find((h) => h.path === route.path);
    if (toolHub) schemas.push(faqSchema(asTuples(toolHub.faqs)));
    const examPage = EXAM_PAGES.find((p) => p.path === route.path);
    if (examPage) schemas.push(faqSchema(asTuples(examPage.faqs)));
  }

  const head = headHtml(meta, schemas);
  let out = template
    .replace(/<title>[\s\S]*?<\/title>/i, "")
    .replace(/<meta\s+name="description"[^>]*\/?>/i, "")
    .replace("</head>", `    ${head}\n  </head>`)
    .replace('<div id="root"></div>', `<div id="root">${html}</div>`)
    .replace(
      "</body>",
      `<script>window.__DATA__=${serialisePrerenderData(pageData)}</script>\n  </body>`,
    );

  const target = join(DIST, route.file);
  await mkdir(dirname(target), { recursive: true });
  await writeFile(target, out, "utf8");

  manifest.push({
    path: route.path,
    lastmod: guardLastmod(route.lastmod, today),
    noindex: /noindex/i.test(meta.robots),
  });
}

await writeFile(join(DIST, ".routes.json"), JSON.stringify({ site: SITE, routes: manifest }, null, 2));
console.log(`prerendered ${routes.length} routes (${detailRoutes.length} detail pages)`);
