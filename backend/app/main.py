import asyncio
import logging
import os
from contextlib import asynccontextmanager, suppress

os.environ["DISABLE_SQLALCHEMY_CEXT"] = "1"

from fastapi import FastAPI, Request
from fastapi.encoders import jsonable_encoder
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from groq import RateLimitError as GroqRateLimitError
from slowapi import _rate_limit_exceeded_handler
from slowapi.errors import RateLimitExceeded

from app.api.v1.deps import EmailNotVerifiedError
from app.api.v1.endpoints import (adaptive, admit_cards, admin, analytics, auth, candidate,
                                  discovery, eligibility, google, job_discoveries, jobs,
                                  jobs_watchdog_api, lifecycle, notifications, user_data,
                                  users)
from app.core.config import settings
from app.core.logging_config import configure_logging
from app.core.rate_limit import client_key, limiter
from app.core.tasks import admit_link_check_loop, exam_deadline_expiry_loop, session_cleanup_loop
from app.services import email_delivery
from app.services.coverage_watchdog import coverage_watchdog_loop
from app.services.jobs_watchdog import jobs_watchdog_loop
from app.services.llm_errors import (
    LLMRateLimited,
    RATE_LIMITED_DETAIL,
    RETRY_AFTER_SECONDS,
)

configure_logging()
logger = logging.getLogger("app")

# Error reporting is optional and off unless configured.
if settings.SENTRY_DSN:
    import sentry_sdk
    sentry_sdk.init(
        dsn=settings.SENTRY_DSN,
        environment=settings.ENVIRONMENT,
        traces_sample_rate=0.1,
        send_default_pii=False,
    )
    logger.info("sentry initialized (environment=%s)", settings.ENVIRONMENT)

# Interactive docs are development-only; production serves no API schema.
# Keep ENVIRONMENT=production in the deploy env and /docs, /redoc and
# /openapi.json all respond 404.
enable_docs = settings.ENVIRONMENT != "production"


@asynccontextmanager
async def lifespan(_app: FastAPI):
    # Confirm the database connection mode once, without logging credentials.
    # Neon pooled endpoints ("-pooler." / :6543) automatically disable
    # asyncpg prepared-statement caching; direct endpoints keep it enabled.
    from app.core.database import DB_SSL_ENABLED, IS_POOLED_CONNECTION

    logger.info(
        "database connection: pooled=%s ssl=%s pool_pre_ping=%s",
        IS_POOLED_CONNECTION,
        DB_SSL_ENABLED,
        settings.ENVIRONMENT != "test",
    )
    if (
        settings.ENVIRONMENT == "production"
        and "neon.tech" in settings.DATABASE_URL.lower()
        and not IS_POOLED_CONNECTION
    ):
        logger.warning(
            "Neon direct endpoint detected — use the '-pooler' host in "
            "DATABASE_URL to avoid connection exhaustion under load"
        )
    if settings.ENVIRONMENT == "production" and not email_delivery.delivery_configured():
        logger.warning(
            "Email delivery is not configured (SMTP_HOST/EMAIL_FROM_EMAIL or "
            "BREVO_API_KEY missing) — verification emails will queue unsent"
        )
    if (
        settings.ENVIRONMENT == "production"
        and email_delivery.delivery_configured()
        and not settings.JOB_RUNNER_TOKEN
    ):
        logger.warning(
            "JOB_RUNNER_TOKEN is not configured — the scheduled email outbox "
            "drain endpoint is disabled and queued mail will not be retried"
        )

    # Idempotent seed: insert any missing SEED_EXAMS rows at startup (never
    # overwrites). The API tests still call _ensure_seed_exams as a safety
    # net because ASGITransport does not run the lifespan hook.
    try:
        from sqlalchemy import select as _select

        from app.core.admit_cards import upsert_admit_cards
        from app.core.database import AsyncSessionLocal
        from app.core.lifecycle_notices import upsert_lifecycle_notices
        from app.core.seed import restore_inactive_seeded_jobs, upsert_seed_exams

        async with AsyncSessionLocal() as db:
            inserted = await upsert_seed_exams(db)
        if inserted:
            logger.info("seeded %d exam notifications (idempotent upsert)", inserted)
        async with AsyncSessionLocal() as db:
            restored = await restore_inactive_seeded_jobs(db)
        if restored:
            logger.info("restored %d open jobs hidden by a stale watchdog flag", restored)
        async with AsyncSessionLocal() as db:
            inserted_cards = await upsert_admit_cards(db)
        if inserted_cards:
            logger.info("seeded %d admit cards (idempotent upsert)", inserted_cards)
        async with AsyncSessionLocal() as db:
            inserted_notices = await upsert_lifecycle_notices(db)
        if inserted_notices:
            logger.info("seeded %d lifecycle notices (idempotent upsert)", inserted_notices)
    except Exception as e:
        if "lifecycle_notices" in str(e):
            logger.error(
                "startup seed failed: lifecycle_notices table missing — "
                "run `alembic upgrade head` (migration a3c8f1d27b4e)"
            )
        elif "admit_cards" in str(e):
            logger.error(
                "startup seed failed: admit_cards table missing — "
                "run `alembic upgrade head` (migration a1c3d5e7f901)"
            )
        else:
            logger.exception("startup seed failed — continuing without it")
    # Prune expired sessions hourly in-process; the DELETE is idempotent, so
    # multiple workers doing it is fine. Also hide closed job notifications
    # twice a day (idempotent flag flip; the query-time filter in
    # eligibility covers a missed run).
    cleanup_task = asyncio.create_task(session_cleanup_loop())
    expiry_task = asyncio.create_task(exam_deadline_expiry_loop())
    # Weekly admit-card coverage watchdog (research only; one-to-one 0.72).
    watchdog_task = asyncio.create_task(coverage_watchdog_loop())
    # Independent Jobs Watchdog: strict 0.72 job coverage, official PDF
    # verification, discovery queue, deadlines and reports. Shares a lock
    # with the scheduled jobswatchdog worker so the two never overlap.
    jobs_watchdog_task = asyncio.create_task(jobs_watchdog_loop())
    # Weekly admit-card link liveness check (HEAD each admit_url; refresh
    # last_checked_at on 2xx, hide on 404/410, alert admin either way).
    link_check_task = asyncio.create_task(admit_link_check_loop())
    try:
        yield
    finally:
        cleanup_task.cancel()
        expiry_task.cancel()
        watchdog_task.cancel()
        jobs_watchdog_task.cancel()
        link_check_task.cancel()
        with suppress(asyncio.CancelledError):
            await cleanup_task
            await expiry_task
            await watchdog_task
            await jobs_watchdog_task
            await link_check_task


# Only exact origins from settings are allowed. The default list covers the
# local dev servers and the deployed Vercel frontend; set CORS_ORIGINS in the
# environment to override for custom domains.
CORS_ORIGINS = list(dict.fromkeys(settings.cors_origins_list))

app = FastAPI(
    title="GovJob Matcher & AI Roadmap API",
    version="1.0.0",
    lifespan=lifespan,
    docs_url="/docs" if enable_docs else None,
    redoc_url="/redoc" if enable_docs else None,
    openapi_url="/openapi.json" if enable_docs else None,
)

app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)


async def _llm_rate_limited_handler(_request: Request, _exc: Exception):
    """Clean 429 + Retry-After when the LLM provider rate-limits a call.

    Backstop for any AI endpoint that does not convert provider errors itself;
    user-facing services raise ``LLMRateLimited`` (see services/llm_errors.py)
    and endpoints may also map it explicitly. Never echoes upstream text.
    """
    return JSONResponse(
        status_code=429,
        content={"detail": RATE_LIMITED_DETAIL},
        headers={"Retry-After": str(RETRY_AFTER_SECONDS)},
    )


app.add_exception_handler(LLMRateLimited, _llm_rate_limited_handler)
app.add_exception_handler(GroqRateLimitError, _llm_rate_limited_handler)


async def _email_not_verified_handler(_request: Request, _exc: Exception):
    return JSONResponse(
        status_code=403,
        content={
            "code": "email_not_verified",
            "detail": "Please verify your email to continue.",
        },
    )


app.add_exception_handler(EmailNotVerifiedError, _email_not_verified_handler)


@app.middleware("http")
async def security_headers(request: Request, call_next):
    """Baseline hardening headers on every response.

    The API serves JSON, so its CSP is a deny-all box. HSTS is only set when
    the deployment is actually HTTPS (ENVIRONMENT=production).
    """
    response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["Content-Security-Policy"] = (
        "default-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"
    )
    # Per-user JSON must never be served from caches (shared or browser).
    # Also prevents a client from reusing a stale response after it changed.
    # Handlers may explicitly opt into public caching (e.g. the SEO listing
    # and detail endpoints). Only default to no-store when they did not.
    if "cache-control" not in response.headers:
        response.headers["Cache-Control"] = "no-store"

    # Diagnostic only: a caller can inspect what identity the rate limiter sees
    # by sending `X-Debug-IP: 1`. It exposes only the caller's own data.
    if request.headers.get("x-debug-ip") == "1":
        response.headers["X-Debug-Client-IP"] = client_key(request)
        response.headers["X-Debug-XFF"] = request.headers.get("x-forwarded-for", "-")
    if settings.ENVIRONMENT == "production":
        response.headers["Strict-Transport-Security"] = (
            "max-age=31536000; includeSubDomains"
        )
    return response


@app.exception_handler(RequestValidationError)
async def validation_error_handler(request: Request, exc: RequestValidationError):
    # Default FastAPI 422 bodies echo the submitted value in "input"; never
    # return passwords (or anything else sensitive) back to the client.
    errors = []
    for err in exc.errors():
        cleaned = {k: v for k, v in err.items() if k != "input"}
        if "password" in [str(part) for part in err.get("loc", ())]:
            cleaned["msg"] = "Invalid password format"
        errors.append(cleaned)
    return JSONResponse(status_code=422, content=jsonable_encoder({"detail": errors}))


@app.exception_handler(Exception)
async def unhandled_exception_handler(request: Request, exc: Exception):
    # Last-resort JSON 500. Starlette installs handlers registered for
    # `Exception` on ServerErrorMiddleware, which is OUTSIDE CORSMiddleware.
    # So this response never passes through CORS and would go back without an
    # Access-Control-Allow-Origin header — the browser then reports the
    # misleading "No 'Access-Control-Allow-Origin' header" error instead of the
    # real 500. Mirror the CORS headers onto error responses for allowed origins.
    logger.exception("unhandled error on %s %s", request.method, request.url.path)
    headers: dict[str, str] = {}
    origin = request.headers.get("origin")
    if origin and origin in CORS_ORIGINS:
        headers = {
            "Access-Control-Allow-Origin": origin,
            "Access-Control-Allow-Credentials": "true",
            "Vary": "Origin",
        }
    return JSONResponse(
        status_code=500,
        content={"detail": "Internal server error"},
        headers=headers,
    )


app.add_middleware(
    CORSMiddleware,
    allow_origins=CORS_ORIGINS,  # exact origins only, never "*" with credentials
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(candidate.router, prefix="/api/v1")
app.include_router(eligibility.router, prefix="/api/v1")
app.include_router(notifications.router, prefix="/api/v1")
app.include_router(auth.router, prefix="/api/v1")
app.include_router(analytics.router, prefix="/api/v1")
app.include_router(google.router, prefix="/api/v1")
app.include_router(users.router, prefix="/api/v1")
app.include_router(user_data.router, prefix="/api/v1")
app.include_router(admin.router, prefix="/api/v1")
app.include_router(jobs.router, prefix="/api/v1")
app.include_router(adaptive.router, prefix="/api/v1/adaptive", tags=["Adaptive Preparation"])
app.include_router(admit_cards.router, prefix="/api/v1")
app.include_router(lifecycle.router, prefix="/api/v1")
app.include_router(discovery.router, prefix="/api/v1")
app.include_router(job_discoveries.router, prefix="/api/v1")
app.include_router(jobs_watchdog_api.router, prefix="/api/v1")


@app.get("/health")
async def health_check():
    return {"status": "ok"}