from pydantic_settings import BaseSettings, SettingsConfigDict
from pydantic import field_validator, model_validator
import re


# Telegram bot tokens are `<numeric bot id>:<35+ char secret>`; chat IDs are
# numeric (private/group) or @channelusername. Reject anything else so a
# token can never be mistaken for a chat id again (values are never echoed).
_TELEGRAM_TOKEN_RE = re.compile(r"^\d+:[A-Za-z0-9_-]{30,}$")
_TELEGRAM_CHAT_RE = re.compile(r"^-?\d{5,20}$|^@[A-Za-z0-9_]{4,32}$")


def mask_secret(value: str, keep: int = 4) -> str:
    """Log-safe rendering of a credential or chat id — never the full value."""
    value = (value or "").strip()
    if not value:
        return "<unset>"
    if len(value) <= keep:
        return "*" * len(value)
    return f"***{value[-keep:]}"



class Settings(BaseSettings):
    PROJECT_NAME: str = "GovJob Matcher API"
    GROQ_API_KEY: str
    # Second Groq key used for automatic rotation when the primary is
    # rate-limited (HTTP 429). Empty = no rotation. Never logged.
    GROQ_API_KEY_EXTRA: str = ""
    # Comma-separated additional Groq keys. Combined with the two fields
    # above (deduplicated) for round-robin rotation on HTTP 429. Never logged.
    GROQ_API_KEYS: str = ""
    GROQ_MODEL: str = "openai/gpt-oss-120b"
    DATABASE_URL: str = "postgresql+asyncpg://postgres:postgres@localhost:5432/govjobs_db"
    TELEGRAM_BOT_TOKEN: str = ""
    # Only used to render the "message @bot" instruction; no secret here.
    TELEGRAM_BOT_USERNAME: str = ""
    # Telegram echoes this value in X-Telegram-Bot-Api-Secret-Token.
    TELEGRAM_WEBHOOK_SECRET: str = ""
    TELEGRAM_LINK_CODE_TTL_MINUTES: int = 10
    # Optional error reporting (sentry.io DSN). Empty = disabled.
    SENTRY_DSN: str = ""
    # Comma-separated allowlist of admin emails for the review queue.
    # Empty = nobody is admin (fail closed).
    ADMIN_EMAILS: str = ""
    # Email digest for newly-published exams. Off unless configured.
    # smtp  -> send via stdlib smtplib using MAIL_SMTP_*
    # (unset) -> disabled; logs at INFO instead
    MAIL_PROVIDER: str = ""
    MAIL_SMTP_HOST: str = ""
    MAIL_SMTP_PORT: int = 587
    MAIL_SMTP_USER: str = ""
    MAIL_SMTP_PASS: str = ""
    MAIL_FROM: str = "GovJob Copilot <no-reply@govjob.example.com>"
    # Comma-separated recipient list for the publish digest. Distinct from the
    # per-user Telegram digests; this is the operator's mailbox.
    MAIL_DIGEST_TO: str = ""
    MAIL_TIMEOUT_SECONDS: int = 10
    # Admin chat that receives pipeline health alerts (zero-link streaks,
    # consecutive failures, robots.txt disables). Unset = skip alerting.
    TELEGRAM_ADMIN_CHAT_ID: str = ""
    # Optional fallback LLM for the extractor (OpenAI-compatible endpoint).
    # Escalated to once per document when the primary model yields a
    # missing/low-confidence critical field. Empty = no fallback.
    LLM_FALLBACK_BASE_URL: str = ""
    LLM_FALLBACK_API_KEY: str = ""
    LLM_FALLBACK_MODEL: str = ""
    ENVIRONMENT: str = "development"

    # --- Auth / session config (all env-driven, no hardcoded secrets) ---
    COOKIE_NAME: str = "session_id"
    # Development/test can keep HTTP cookies; production MUST send HTTPS-only
    # session cookies. Unset (None) means "derive from ENVIRONMENT".
    COOKIE_SECURE: bool | None = None
    # "lax" (default, same-site deployments) or "none" (cross-origin frontend).
    COOKIE_SAMESITE: str = "lax"
    SESSION_TTL_DAYS: int = 7
    # Comma-separated list of exact frontend origins. Never "*" with credentials.
    # The custom domain is canonical; the Vercel URL is kept during migration.
    CORS_ORIGINS: str = (
        "http://localhost:5173,http://localhost:8080,"
        "https://www.rozgarboard.in,https://govjob-ai-copilot.vercel.app"
    )
    # "memory://" works single-process; point at redis://<host> in multi-worker prod.
    RATE_LIMIT_STORAGE_URL: str = "memory://"

    # --- Google sign-in (custom OIDC authorization code + PKCE) ---
    # Off by default so deploys without credentials keep working unchanged.
    GOOGLE_AUTH_ENABLED: bool = False
    GOOGLE_CLIENT_ID: str = ""
    GOOGLE_CLIENT_SECRET: str = ""
    # Must exactly match the URI registered in the Google Cloud Console.
    GOOGLE_REDIRECT_URI: str = ""
    # Signs the short-lived state/nonce/PKCE cookie; never log or commit it.
    OAUTH_STATE_SECRET: str = ""
    # Where the callback redirects after issuing our own session cookie.
    # Must be the canonical domain that starts the Google flow (the state
    # cookie is domain-scoped, so start and callback must share a domain).
    FRONTEND_URL: str = "https://www.rozgarboard.in"

    # --- Email OTP delivery (Brevo SMTP, optional HTTPS API fallback) ---
    # Empty defaults keep deploys/tests working without mail credentials; the
    # outbox queues mail and the runner drains it once SMTP is configured.
    # Never log these values (SMTP_PASSWORD / BREVO_API_KEY are secrets).
    SMTP_HOST: str = ""
    # 2525 = Brevo STARTTLS; Render blocks outbound 25/465/587.
    SMTP_PORT: int = 2525
    SMTP_USERNAME: str = ""
    SMTP_PASSWORD: str = ""
    EMAIL_FROM_EMAIL: str = ""
    EMAIL_FROM_NAME: str = "RozgarBoard"
    # Optional HTTPS fallback when outbound SMTP is unavailable.
    BREVO_API_KEY: str = ""
    # Shared secret for the scheduled outbox-drain runner endpoint.
    JOB_RUNNER_TOKEN: str = ""
    # Comma-separated CIDRs trusted to append forwarding headers (Render/
    # loopback + Cloudflare edge ranges). Peers outside these ranges can never
    # spoof a client IP.
    TRUSTED_PROXY_IPS: str = (
        "10.0.0.0/8,127.0.0.1/32,::1/128,"
        "173.245.48.0/20,103.21.244.0/22,103.22.200.0/22,103.31.4.0/22,"
        "141.101.64.0/18,108.162.192.0/18,190.93.240.0/20,188.114.96.0/20,"
        "197.234.240.0/22,198.41.128.0/17,162.158.0.0/15,104.16.0.0/13,"
        "104.24.0.0/14,172.64.0.0/13,131.0.72.0/22,"
        "2400:cb00::/32,2606:4700::/32,2803:f800::/32,2405:b500::/32,"
        "2405:8100::/32,2a06:98c0::/29,2c0f:f248::/32"
    )

    @model_validator(mode="after")
    def derive_cookie_security(self) -> "Settings":
        samesite = self.COOKIE_SAMESITE.strip().lower()
        if samesite not in ("lax", "none", "strict"):
            raise ValueError("COOKIE_SAMESITE must be one of 'lax', 'none' or 'strict'")
        self.COOKIE_SAMESITE = samesite

        if self.COOKIE_SECURE is None:
            self.COOKIE_SECURE = self.ENVIRONMENT == "production"
        elif self.ENVIRONMENT == "production" and not self.COOKIE_SECURE:
            raise ValueError("COOKIE_SECURE must be true in production (HTTPS)")

        if self.ENVIRONMENT == "production":
            if self.RATE_LIMIT_STORAGE_URL.startswith("memory://"):
                raise ValueError(
                    "RATE_LIMIT_STORAGE_URL must be shared storage (e.g. redis://...) in production"
                )
            if samesite == "none" and not self.COOKIE_SECURE:
                raise ValueError("COOKIE_SAMESITE=none requires COOKIE_SECURE=true")
            if "postgres:postgres@" in self.DATABASE_URL:
                raise ValueError(
                    "Refusing to run as the postgres superuser in production — "
                    "use a least-privilege application role"
                )
        if self.GOOGLE_AUTH_ENABLED:
            missing = [
                name
                for name, value in (
                    ("GOOGLE_CLIENT_ID", self.GOOGLE_CLIENT_ID),
                    ("GOOGLE_CLIENT_SECRET", self.GOOGLE_CLIENT_SECRET),
                    ("GOOGLE_REDIRECT_URI", self.GOOGLE_REDIRECT_URI),
                    ("OAUTH_STATE_SECRET", self.OAUTH_STATE_SECRET),
                )
                if not value.strip()
            ]
            if missing:
                raise ValueError("Google auth enabled but missing: " + ", ".join(missing))
        return self

    @field_validator("TELEGRAM_BOT_TOKEN", mode="after")
    @classmethod
    def validate_bot_token(cls, v: str) -> str:
        v = v.strip()
        if v and not _TELEGRAM_TOKEN_RE.match(v):
            raise ValueError("TELEGRAM_BOT_TOKEN must be '<bot_id>:<secret>' (value masked)")
        return v

    @field_validator("TELEGRAM_ADMIN_CHAT_ID", mode="after")
    @classmethod
    def validate_admin_chat_id(cls, v: str) -> str:
        v = v.strip()
        if v and not _TELEGRAM_CHAT_RE.match(v):
            raise ValueError(
                "TELEGRAM_ADMIN_CHAT_ID must be a numeric chat id or @channelusername, "
                "NOT a bot token (value masked)"
            )
        return v

    @property
    def telegram_admin_ready(self) -> bool:
        return bool(self.TELEGRAM_BOT_TOKEN and self.TELEGRAM_ADMIN_CHAT_ID)

    @field_validator("DATABASE_URL", mode="after")
    @classmethod
    def force_asyncpg_driver(cls, v: str) -> str:
        if v.startswith("postgresql://"):
            v = v.replace("postgresql://", "postgresql+asyncpg://", 1)
        elif v.startswith("postgresql+psycopg://"):
            v = v.replace("postgresql+psycopg://", "postgresql+asyncpg://", 1)

        # Neon's dashboard connection strings carry libpq-only query options
        # (`sslmode`, `channel_binding`) that asyncpg does not accept as connect
        # args. Strip them; asyncpg negotiates TLS by default and Neon requires
        # it, so dropping the flags keeps the connection encrypted.
        if "?" in v:
            base, _, query = v.partition("?")
            kept = [
                part for part in query.split("&")
                if part.split("=", 1)[0].lower() not in {"sslmode", "channel_binding"}
            ]
            v = base + ("?" + "&".join(kept) if kept else "")
        return v

    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    @property
    def cors_origins_list(self) -> list[str]:
        return [origin.strip() for origin in self.CORS_ORIGINS.split(",") if origin.strip()]


settings = Settings()
