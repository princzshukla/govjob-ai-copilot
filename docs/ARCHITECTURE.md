# Architecture & Operations

How RozgarBoard / GovJob Copilot runs in production, which services do what,
and how job data travels from a government portal to a candidate's browser.

Last reviewed: 2026-12-05.

---

## 1. Production topology

```
User (India)
   │ HTTPS
   ▼
Cloudflare  ── DNS, edge CDN, WAF, auth rate-limit rule
   │           (cache rule: BYPASS for /api/*)
   ▼
Vercel  ── frontend/  React 19 + Vite 8, pre-rendered static site
   │        • serves HTML / CSS / hashed JS from dist/
   │        • redirects everything to https://www.rozgarboard.in
   │        • rewrites /api/:path* → Render (server-side, same-origin)
   │
   ▼
Render  ── backend/  Docker image, FastAPI + Uvicorn
   │        • runs `python migrate.py` (Alembic, advisory-locked) at boot
   │        • serves /api/v1/* and /health
   │        • runs watchdog / cleanup loops in-process
   │
   ├──► PostgreSQL      all dynamic data (DATABASE_URL)
   ├──► Redis           shared rate-limit counters (production only)
   ├──► Groq LLM        PDF extraction, roadmaps, quiz generation
   ├──► Telegram Bot    admin alerts, digests, account linking
   ├──► Google OAuth    optional sign-in (OIDC + PKCE)
   └──► Sentry / SMTP   optional error reporting / email digest

Local Windows machine (Task Scheduler)
   └── scripts/run_worker.py
         • poller        → app.services.layer1_poller --once
         • layer2        → app.services.layer2_worker --drain
         • jobswatchdog  → app.services.jobs_watchdog_worker --once
         Logs: logs/poller.log, logs/layer2.log, logs/jobs_watchdog.log
```

The local scheduler is part of the runtime: the scraping workers are **not**
started by Render. If the machine is off, automatic discovery pauses; the API
and its in-process loops keep running on Render.

---

## 2. Service responsibilities

| Service | Responsibility | Evidence / config |
|---|---|---|
| **Cloudflare** | DNS, DDoS/WAF, edge caching, brute-force rule on `/api/v1/auth/`. Public listing JSON is cached at the edge; every other API path bypasses cache. | `docs/CLOUDFLARE_SETUP.md` |
| **Vercel** | Hosts the pre-rendered frontend and assets; rewrites `/api/*` to Render; canonical-host redirect. | `frontend/vercel.json`, `frontend/package.json` |
| **Render** | Runs the API container, migrations, health check, and in-process background loops. | `render.yaml`, `Dockerfile`, `backend/app/main.py` |
| **PostgreSQL** | Jobs, admit cards, users/sessions, profiles, roadmaps, analytics, pipeline state. | `backend/app/core/database.py`, `backend/app/models/*` |
| **Redis** | Shared rate-limit storage. Production refuses `memory://`. Keys are per-account or per-IP via `CF-Connecting-IP` (edge marker required). | `backend/app/core/config.py`, `rate_limit.py`, `api/v1/deps.py` |
| **Groq / fallback LLM** | Extracts fields from notification PDFs; generates roadmaps and quiz content. | `notification_extractor.py`, `roadmap_generator.py` |
| **Telegram** | Admin health alerts, publish digest, per-user job alerts, link-code webhook. | `notifier.py`, `api/v1/endpoints/notifications.py` |
| **Google OAuth** | Optional sign-in; disabled unless all four credentials are set. | `api/v1/endpoints/google.py`, `config.py` |
| **GitHub Actions** | CI (Postgres + Alembic + pytest + frontend build) and weekly analytics report. | `.github/workflows/ci.yml`, `analytics-report.yml` |
| **Windows Task Scheduler** | Runs Layer-1 poller, Layer-2 extractor, Jobs Watchdog locally with file locks. | `scripts/run_worker.py`, `logs/` |

---

## 3. Request flow

### Page load (SEO-friendly static first)

1. `npm run build` in `frontend/` runs the Vite client build, the SSR bundle,
   then `scripts/prerender.mjs`.
2. Prerender calls the production API at build time:
   - `GET /api/v1/eligibility/exams?status=all`
   - `GET /api/v1/admit-cards`
3. It writes one HTML file per public route **and per job/admit-card detail
   page**, with per-page meta tags, JSON-LD and hydration data.
4. A visitor gets that static HTML from Vercel/Cloudflare, then the SPA
   hydrates and makes live same-origin calls to `/api/v1/...`.

### API call

```
Browser → https://www.rozgarboard.in/api/v1/...
        → Vercel rewrite (same origin, cookie stays first-party)
        → https://govjob-ai-copilot.onrender.com/api/v1/...
        → FastAPI router → SQLAlchemy → PostgreSQL → JSON
```

Same-origin is deliberate: the session cookie is `HttpOnly` and `SameSite`,
and cross-origin cookies are blocked by browsers (notably mobile Safari).
See `frontend/src/lib/api.ts` and `frontend/vercel.json`.

### Key endpoints

| Endpoint | Serves | Reads |
|---|---|---|
| `GET /api/v1/eligibility/exams` | Open (or all) job notifications | `exam_notifications` |
| `GET /api/v1/eligibility/exams/{key}` | One job detail page | `exam_notifications` |
| `POST /api/v1/eligibility/check` | Verdict + rule-by-rule reasons | `exam_notifications` + `matcher.py` |
| `POST /api/v1/eligibility/generate-roadmap/{id}` | AI study roadmap | Groq + `saved_roadmaps` |
| `GET /api/v1/admit-cards` | Admit-card links | `admit_cards` |
| `POST /api/v1/auth/register` / `login` | Accounts + sessions | `users`, `sessions` |
| `GET /api/v1/auth/me` | Current user | `users`, `sessions` |
| `POST /api/v1/analytics/events` | Product analytics | `analytics_events` |
| `POST /api/v1/notifications/telegram/*` | Link + webhook | `telegram_links` |
| `/api/v1/admin/*`, `/discovery/*` | Review queue, watchdog control | pipeline tables |

### Caching

- Public job/admit listing and detail handlers set
  `Cache-Control: public, max-age=60, s-maxage=300, stale-while-revalidate=600`
  via `backend/app/core/caching.py`.
- Cloudflare caches only those public GET paths (`/api/v1/eligibility/exams*`
  and `/api/v1/admit-cards*`) with a 5-minute edge TTL; auth, admin,
  notification, profile and analytics routes bypass cache. Hashed `/assets/*`
  are cached at the edge and marked immutable.
- Per-user JSON defaults to `Cache-Control: no-store` via middleware.

### Auth

- Password hashing: Argon2.
- Session: random ID in an `HttpOnly` cookie (`session_id`), row in `sessions`,
  TTL `SESSION_TTL_DAYS` (default 7), pruned hourly.
- Google sign-in: authorization code + PKCE, short-lived signed state cookie,
  then the same session cookie is issued.
- Rate limits use Redis in production; `memory://` is rejected when
  `ENVIRONMENT=production`.

---

## 4. How data gets into the database

### A. Curated seed (what most listings come from)

```
backend/app/core/seed.py                      hand-curated notifications
backend/app/core/approved_job_discoveries.json admin-approved overlay
              │
              ▼ startup + first /exams call
       upsert_seed_exams()
              │  insert missing rows, refresh provenance/deadline only
              ▼
       exam_notifications
```

The overlay is how a manually added job (for example the UP Police SI and
NSCL rows added on 2026-12-05) reaches production: merge to `main` → Render
restarts → startup upsert inserts it. No migration is needed for data rows.

### B. Automated discovery pipeline

```
Official government portals (SSC JSON API, UPSC, state boards, PSUs)
        │
        ▼  Layer 1: layer1_poller
scrape_sources ──► scrape_logs (audit trail)
        │          conditional GET (ETag/Last-Modified), robots.txt,
        │          css-scoped hashing, exponential backoff
        ▼
raw_discovered_links  (dedup: source + URL, ad-number dedup_key)
        │
        ▼  Layer 2: layer2_worker
PDF download (magic-byte check, 25 MB cap)
        ▼
extraction_cache ──► LLM extraction ──► extraction_results
                                          status: auto | review | rejected
        │
        ├── auto   ──► exam_publisher ──► exam_notifications
        └── review ──► admin review queue (human approval only)
```

Safety rules:

- Nothing is published without provenance (`official_pdf_url` / `source_url`).
- Missing critical fields, scanned/image-only PDFs and low confidence become
  `review`, never a confident verdict.
- `apply_url` is only set when the official notice prints one; it is never
  guessed.
- Layer 2 stops at `WORKER_DAILY_TOKEN_BUDGET` (default 40,000 estimated
  tokens/day) and skips links that fail 3 times.

### C. Watchdogs and scheduled loops

| Loop | Runs where | Interval | Purpose |
|---|---|---|---|
| Coverage watchdog | Render (in-process) | weekly | Admit-card coverage vs `sarkariresult.com.cm`; feeds the discovery queue. |
| Jobs Watchdog | Render in-process **and** local scheduler (shared lock) | daily | Strict 0.72 job coverage, official-PDF verification, deadline checks, reports. |
| Exam deadline expiry | Render (in-process) | 12 h | Hides closed jobs; query-time filter is the backstop. |
| Session cleanup | Render (in-process) | 1 h | Deletes expired sessions. |
| Admit-link liveness | Render (in-process) | weekly | HEAD-checks admit URLs; hides 404/410 links. |
| Layer 1 / Layer 2 / Jobs Watchdog CLI | Local Windows Task Scheduler | per task | Scraping and extraction, file-locked via `scripts/run_worker.py`. |

The aggregator (`sarkariresult.com.cm`) is used only as a **lead** for
coverage checks. Every published job must be sourced from the official
notification.

---

## 5. Database tables (main ones)

| Area | Tables |
|---|---|
| Jobs | `exam_notifications`, `exam_notification_changes`, `jobs_watchdog_reports` |
| Admit cards | `admit_cards` |
| Users / auth | `users`, `sessions`, `telegram_links`, `telegram_link_codes` |
| Candidate | `candidate_profiles`, `eligibility_reports` |
| Study | `saved_roadmaps`, `roadmap_progress`, `question_bank`, `quiz_attempts`, `topic_mastery`, `question_reports` |
| Analytics | `analytics_events` |
| Pipeline | `scrape_sources`, `scrape_logs`, `raw_discovered_links`, `extraction_cache`, `extraction_results`, `token_budget` |
| Discovery | `notification_discovery_queue`, `discovery_history` |

Schema changes are Alembic migrations in `backend/alembic/versions/`; Render
runs `migrate.py` before starting Uvicorn.

---

## 6. Environment and deployment

### Required in production

| Variable | Why |
|---|---|
| `DATABASE_URL` | PostgreSQL connection (asyncpg). On Neon use the **pooled** host (`...-pooler.<region>.aws.neon.tech`) so Render's 10-connection pool does not exhaust the direct endpoint. The app disables asyncpg prepared-statement caching for poolers and sets `pool_pre_ping=True`; startup logs `database connection: pooled=... ssl=...` and warns on a Neon direct host. |
| `GROQ_API_KEY` | PDF extraction and roadmap/quiz generation. |
| `ENVIRONMENT=production` | Enables secure cookies, disables `/docs`, enforces shared rate-limit storage. |
| `RATE_LIMIT_STORAGE_URL` | Must be shared (`redis://...`) in production. |
| `COOKIE_SECURE=true` | HTTPS-only session cookie. |
| `CORS_ORIGINS` | Exact frontend origins; never `*` with credentials. |
| `TRUSTED_PROXY_IPS` | Proxy CIDRs trusted for forwarded client IPs in `app.core.rate_limit`; uvicorn proxy headers are disabled (default covers Render loopback + Cloudflare). |

Optional: `TELEGRAM_BOT_TOKEN`, `TELEGRAM_ADMIN_CHAT_ID`, `LLM_FALLBACK_*`,
`GOOGLE_*` (all five), `SENTRY_DSN`, `MAIL_*`, `WORKER_DAILY_TOKEN_BUDGET`.

### Deploy flow

1. Push to `main`.
2. **Render** builds the root `Dockerfile` with `backend/` as context, runs
   `migrate.py`, then starts Uvicorn. Health check: `GET /health`.
3. **Vercel** builds `frontend/` (`tsc -b`, client build, SSR build,
   prerender, sitemap) and publishes `dist/`.
4. **GitHub Actions** runs backend tests (Postgres + migrations), the pipeline
   job, and frontend typecheck/tests/build.

### Operational caveats

1. **Discovery depends on the local machine.** Layer 1 / Layer 2 run from
   Windows Task Scheduler, not Render. Monitor `logs/poller.log` and
   `logs/layer2.log`.
2. **Single-instance assumption.** In-process loops run per Render instance;
   scaling out duplicates watchdogs and cleanup. Make them distributed-locked
   or move them to dedicated workers before scaling.
3. **Build depends on the live API.** Prerender fetches from Render at build
   time; if the API is down or asleep, the Vercel build fails after retries.
4. **Keep `/api` same-origin.** Changing the Vercel rewrite to a cross-origin
   URL breaks cookie-based login persistence.
5. **LLM spend is capped but real.** Layer 2 has a daily token budget; roadmap
   generation has per-user and server-wide cooldowns.

---

## 7. Where to look in the repo

| Concern | File |
|---|---|
| API entrypoint, routers, lifespan loops | `backend/app/main.py` |
| Settings and production validation | `backend/app/core/config.py` |
| DB engine / session / pooler handling | `backend/app/core/database.py` |
| Curated job data + overlay loader | `backend/app/core/seed.py`, `approved_job_discoveries.json` |
| Eligibility rules | `backend/app/services/matcher.py` |
| Layer 1 discovery | `backend/app/services/layer1_poller.py` |
| Layer 2 extraction | `backend/app/services/layer2_worker.py` |
| Publish gate | `backend/app/services/exam_publisher.py` |
| Coverage / Jobs Watchdog | `backend/app/services/coverage_watchdog.py`, `jobs_watchdog.py` |
| Local worker launcher | `scripts/run_worker.py` |
| Frontend API client | `frontend/src/lib/api.ts` |
| Prerender / SEO build | `frontend/scripts/prerender.mjs` |
| Deploy config | `render.yaml`, `Dockerfile`, `frontend/vercel.json` |
| Edge / DNS setup | `docs/CLOUDFLARE_SETUP.md` |
