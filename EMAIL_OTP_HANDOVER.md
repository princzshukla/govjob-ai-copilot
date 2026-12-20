# Email OTP verification — handover to owner

## Summary

This contribution adds Brevo-backed email OTP verification and resend. Password accounts must verify their email before using business endpoints; Google accounts are auto-verified. Enforcement is server-side (unverified calls get HTTP 403), and no plaintext OTP is ever shown on screen, returned in API responses, or logged. All credentials are supplied via environment variables only.

## What you need to do

- [ ] Pull the latest `main` (the implementation commit is already on `main`).
- [ ] In Brevo: add and verify a sender address, and create an SMTP key (optionally a Brevo API key as fallback).
- [ ] In Render: set the env vars from the table below and redeploy; pending migrations run automatically on startup.
- [ ] In GitHub: add Actions secret `JOB_RUNNER_TOKEN` matching Render, and optionally the variable `API_BASE_URL` (defaults to the Render URL).
- [ ] Test signup with a real inbox you own and walk through the manual verification checklist below.

No secrets or real credentials are committed in the repo; Render env vars are declared with `sync: false` in `render.yaml`.

## Commit

The implementation commit on `main` is `feat(auth): add Brevo email OTP verification and security hardening` (`385d9a9`). No new dependencies were added.

## Key files

- `backend/app/services/email_verification.py` — OTP generation, hashing, TTL, attempts, resend cooldown.
- `backend/app/services/email_delivery.py` — Brevo SMTP + HTTPS API delivery, `delivery_configured()`.
- `backend/app/api/v1/endpoints/auth.py` — verify/resend endpoints and verification gating.
- `backend/app/api/v1/endpoints/jobs.py` — `POST /api/v1/jobs/run` outbox drain endpoint.
- `backend/app/core/rate_limit.py` — per-IP/per-user limits and trusted-proxy client IP resolution.
- `backend/app/models/auth.py` — `verification_codes` and `email_outbox` ORM models.
- `backend/alembic/versions/e9b4c7a1d2f6_email_verification_and_outbox.py` — additive migration.
- `frontend/src/pages/VerifyEmailPage.tsx` — `/verify-email` page (6-digit input, resend countdown).
- `frontend/src/lib/api.ts` — API client changes.
- `.github/workflows/email-outbox.yml` — hourly/on-demand outbox drain workflow.
- `render.yaml` — declares the new env vars with `sync: false`.
- Tests: `backend/tests/test_email_verification.py`, `test_rate_limit_key.py`, `test_auth.py`, `test_google_auth.py`, `frontend/src/lib/api.auth.test.ts`, `frontend/src/lib/emailVerification.test.ts`.

## What changed

- Password signup/login still works password-only, but new password accounts (and any
  existing account with `email_verified_at` unset) must verify their email before using
  business endpoints. Unverified calls return HTTP 403
  `{"code":"email_not_verified","detail":"Please verify your email to continue."}`.
  `/auth/me` and `DELETE /users/me` remain available so an unverified user can inspect
  state or delete their account.
- Google accounts are auto-verified and never need an OTP.
- New endpoints: `POST /api/v1/auth/verify-email/confirm` (body `{"code":"123456"}`),
  `POST /api/v1/auth/verify-email/resend` (requires a signed-in session; verified
  accounts get a 204 no-op; 45s cooldown returns 429 with `Retry-After`), plus
  `POST /api/v1/jobs/run` (Bearer `JOB_RUNNER_TOKEN`) used by the scheduled outbox drain.
- Frontend: new `/verify-email` page (6-digit code input, resend countdown starting only
  after a send attempt or 429), redirects for unverified users after login/register and
  on 403; the page is `noindex, nofollow` and excluded from the sitemap.
- New migration `e9b4c7a1d2f6_email_verification_and_outbox.py` adds `verification_codes`
  and `email_outbox` tables; `users.email_verified_at` (already added by earlier migration
  `2ffb5e9a2d9c_user_ownership_links_and_profile_fields.py`) is what verification now
  sets. `migrate.py` applies pending migrations automatically on Render deploy.
- OTP security: 6 digits from CSPRNG, Argon2 hash at rest, 10-minute TTL, 5 attempts max,
  one active code per (user, purpose), 45s resend cooldown, per-IP + per-user rate limits,
  no code returned in API responses or logged, outbox body redacted after successful send.
- Email delivery: Brevo SMTP port 2525 STARTTLS via `smtplib`, optional Brevo HTTPS API
  fallback (`BREVO_API_KEY`), outbox + immediate background send + hourly GitHub Actions
  drain. With no email config, production register/resend fails closed with 503
  `Email delivery is not configured.` and existing outbox rows stay pending; production
  startup logs a warning. Production also warns when email delivery is configured but
  `JOB_RUNNER_TOKEN` is unset (the drain endpoint is disabled and queued mail won't
  retry).
- No new dependencies.

## Environment variables (set in Render dashboard; `render.yaml` already declares them with `sync: false`)

| Variable | Required when | Value/example | Notes |
|---|---|---|---|
| `SMTP_HOST` | sending via SMTP | `smtp-relay.brevo.com` | Brevo SMTP relay |
| `SMTP_PORT` | sending via SMTP | `2525` | STARTTLS; Render blocks 25/465/587 |
| `SMTP_USERNAME` | sending via SMTP | Brevo SMTP login (e.g. `<xxxx@smtp-brevo.com>` from Brevo SMTP & API page) | sensitive; keep in Render only |
| `SMTP_PASSWORD` | sending via SMTP | Brevo SMTP key (starts with `xsmtpsib-...`) | secret |
| `EMAIL_FROM_EMAIL` | sending via SMTP or API | verified sender email in Brevo | must be a Brevo-verified sender |
| `EMAIL_FROM_NAME` | optional | `RozgarBoard` | default |
| `BREVO_API_KEY` | optional | Brevo API key (`xkeysib-...`) | optional HTTPS fallback if SMTP is blocked; not needed if SMTP works |
| `JOB_RUNNER_TOKEN` | hourly outbox drain | long random string (e.g. `python -c "import secrets;print(secrets.token_urlsafe(32))"`) | must match GitHub secret below; endpoint returns 404 when unset |
| `TRUSTED_PROXY_IPS` | optional | built-in default: Render loopback (`10.0.0.0/8,127.0.0.1/32,::1/128`) + Cloudflare's published IPv4/IPv6 edge ranges | sensible default includes Render loopback + Cloudflare ranges; override only if the proxy chain changes |

SMTP and Brevo API can both be set; SMTP is preferred when configured, and the API is
tried if SMTP fails. Delivery is considered configured when (`SMTP_HOST` and
`EMAIL_FROM_EMAIL`) or (`BREVO_API_KEY` and `EMAIL_FROM_EMAIL`) are set
(`delivery_configured()` in `backend/app/services/email_delivery.py`). `SMTP_PORT`
defaults to 2525.

## Setup steps

1. **Brevo:** create an account, add and verify the sender address (`EMAIL_FROM_EMAIL`),
   and create an SMTP key for `SMTP_USERNAME`/`SMTP_PASSWORD` (or an API key for
   `BREVO_API_KEY`).
2. **Render:** add the env vars above on the backend service and redeploy. Migrations run
   automatically on startup, and the delivery startup warning disappears once delivery
   is configured (a separate warning appears if `JOB_RUNNER_TOKEN` is still unset). On
   the free plan, outbound SMTP uses port 2525 because Render blocks 25/465/587.
3. **GitHub:** repo Settings → Secrets and variables → Actions → add secret
   `JOB_RUNNER_TOKEN` (same value as Render); optionally add variable `API_BASE_URL`
   (defaults to `https://govjob-ai-copilot.onrender.com`). The workflow
   `.github/workflows/email-outbox.yml` runs hourly (and on manual dispatch) and skips
   itself when the secret is absent.
4. **Deliverability/quota:** Brevo's free tier has a daily cap of roughly 300 emails/day;
   don't spam test signups.

## Verification & security review

- **Backend full suite at handover:** 485 passed, 25 failed, 1 skipped. The 25 failures
  are pre-existing remote-seed-data `varchar(50)` truncation failures unrelated to this
  work (same baseline before the change).
- **After the final rate-limit security fix:** targeted tests (rate-limit key, email
  verification, auth, Google auth) — 65 passed.
- **Frontend:** 54 vitest tests passed; `npm run build` passed (tsc + client + SSR +
  prerender + sitemap). `/verify-email` prerenders with no OTP/code leak, is
  `noindex, nofollow`, and is excluded from the sitemap.
- **Independent security review (2 rounds):** found and fixed (1) a rate-limit bucket
  bypass via uvicorn's `--forwarded-allow-ips=*` trusting the leftmost `X-Forwarded-For`
  entry and (2) spoofed edge headers/peer opt-in. The final logic trusts only the
  rightmost-untrusted `X-Forwarded-For` entry behind `TRUSTED_PROXY_IPS` (Render +
  Cloudflare ranges), and the production Dockerfiles run uvicorn with
  `--no-proxy-headers`; regression tests were added. The final fix was verified by tests
  after round 2. One deployment-level hardening step remains advisable: restrict direct
  access to the Render origin (Cloudflare origin lockdown / Render IP allowlist), and if
  Vercel egress ever uses distinct IPs, extend `TRUSTED_PROXY_IPS`.

## Manual verification checklist

1. Register with a real inbox you own → response has `email_verified: false`; UI lands on
   `/verify-email`; no code appears anywhere on screen or in API responses/logs.
2. Email arrives from the sender. Submit a wrong code twice (attempts are counted, generic
   `That code is invalid or has expired.`, HTTP 400), then the correct code → 200,
   redirect to home, business API calls succeed.
3. Resend immediately → 429 with `Please wait 45 seconds before requesting another code.`
   (and `Retry-After`); the button shows a countdown only after a send attempt. After 45s
   resend works and invalidates the previous code.
4. Google sign-in → no verify page, `email_verified: true`.
5. Unverified account hitting any business endpoint → 403 `email_not_verified`.
6. If mail doesn't arrive: check Render logs/outbox rows and the `POST /api/v1/jobs/run`
   response counts (`{"ok":true,"sent":N,"failed":M}`) using
   `Authorization: Bearer <JOB_RUNNER_TOKEN>`.

## Operational notes

- **Outbox:** mail is queued in `email_outbox` inside the same transaction as the code; a
  background task attempts an immediate send after the request, and unresolved rows are
  retried by the hourly job. Sent rows have their body redacted; pending/failed rows keep
  the body so they can be retried, and failed rows track `attempts`/`last_error`. Pending
  outbox bodies contain the OTP, so treat them as sensitive.
- **Client IP trust / proxy headers:** the production Dockerfiles run uvicorn with
  `--no-proxy-headers` because `--forwarded-allow-ips=*` would let uvicorn set the client
  identity from the attacker-controlled leftmost `X-Forwarded-For` entry. Client IP trust
  is handled in `app/core/rate_limit.py` via `TRUSTED_PROXY_IPS`. Do not re-enable
  wildcard `forwarded-allow-ips`; if you add/change proxies, update `TRUSTED_PROXY_IPS`
  and verify the resolved client IP with `X-Debug-IP: 1`
  (`X-Debug-Client-IP`/`X-Debug-XFF` response headers).
- **Rollback:** revert the implementation commit `feat(auth): add Brevo email OTP
  verification and security hardening`; the migration is additive, so the tables can stay
  (or be dropped via a new migration). Do not edit the shipped migration.
- **Local checks:** from `backend/`, run targeted pytest with `TEST_DATABASE_URL` set, e.g.
  `TEST_DATABASE_URL=... python -m pytest tests/test_email_verification.py -q`; from
  `frontend/`, run `npm test` and `npm run build`.
- **Credentials:** only in env/settings; nothing secret is committed in the repo.

## Known limitations / notes

- **Vercel egress assumption:** client IP trust assumes Vercel egress arrives via the
  trusted proxy ranges above; if Vercel egress ever uses distinct IPs, extend
  `TRUSTED_PROXY_IPS`.
- **Origin lockdown:** restrict direct access to the Render origin (Cloudflare origin
  lockdown / Render IP allowlist) as defense-in-depth.
- **Outbox delivery is at-least-once:** a duplicate send is possible only if the DB commit
  fails after the SMTP send.
- **Sensitive pending rows:** pending outbox rows contain the OTP, so treat DB access
  accordingly.
- **Brevo quota:** the free tier caps sending at roughly 300 emails/day.
