"""Transactional email delivery for the outbox.

SMTP (Brevo STARTTLS on port 2525) is preferred; the Brevo HTTPS API is used
when SMTP fails or is not configured. When neither is configured the outbox
is left untouched (pending with the body intact) so local/dev and tests can
inspect queued mail without sending anything.

Secrets and message bodies are never logged.
"""
from __future__ import annotations

import logging
import smtplib
import ssl
from datetime import datetime, timezone
from email.message import EmailMessage
from email.utils import formataddr

import httpx
from sqlalchemy import select
from starlette.concurrency import run_in_threadpool

from app.core.config import settings
from app.core.database import AsyncSessionLocal
from app.models.auth import EmailOutbox

logger = logging.getLogger(__name__)

REDACTED_BODY = "[redacted after sending]"

_SMTP_TIMEOUT_SECONDS = 15
_BREVO_API_URL = "https://api.brevo.com/v3/smtp/email"


def smtp_configured() -> bool:
    return bool(settings.SMTP_HOST.strip() and settings.EMAIL_FROM_EMAIL.strip())


def brevo_api_configured() -> bool:
    return bool(settings.BREVO_API_KEY.strip() and settings.EMAIL_FROM_EMAIL.strip())


def delivery_configured() -> bool:
    return smtp_configured() or brevo_api_configured()


def _from_name() -> str:
    return (settings.EMAIL_FROM_NAME or "RozgarBoard").strip() or "RozgarBoard"


def _send_smtp_sync(to_email: str, subject: str, body: str) -> None:
    message = EmailMessage()
    message["Subject"] = subject
    message["From"] = formataddr((_from_name(), settings.EMAIL_FROM_EMAIL))
    message["To"] = to_email
    message.set_content(body)

    context = ssl.create_default_context()
    with smtplib.SMTP(
        settings.SMTP_HOST,
        settings.SMTP_PORT or 2525,
        timeout=_SMTP_TIMEOUT_SECONDS,
    ) as smtp:
        smtp.ehlo()
        smtp.starttls(context=context)
        smtp.ehlo()
        if settings.SMTP_USERNAME:
            smtp.login(settings.SMTP_USERNAME, settings.SMTP_PASSWORD)
        smtp.send_message(message)


async def _send_brevo_api(to_email: str, subject: str, body: str) -> None:
    payload = {
        "sender": {"name": _from_name(), "email": settings.EMAIL_FROM_EMAIL},
        "to": [{"email": to_email}],
        "subject": subject,
        "textContent": body,
    }
    headers = {
        "api-key": settings.BREVO_API_KEY,
        "content-type": "application/json",
        "accept": "application/json",
    }
    async with httpx.AsyncClient(timeout=15.0) as client:
        resp = await client.post(_BREVO_API_URL, json=payload, headers=headers)
    if resp.status_code >= 400:
        raise RuntimeError(f"Brevo API returned HTTP {resp.status_code}")


async def _send_email(to_email: str, subject: str, body: str) -> None:
    if smtp_configured():
        try:
            await run_in_threadpool(_send_smtp_sync, to_email, subject, body)
            return
        except Exception as exc:
            if not brevo_api_configured():
                raise
            logger.warning(
                "SMTP delivery failed (%s); falling back to Brevo API",
                type(exc).__name__,
            )
    if brevo_api_configured():
        await _send_brevo_api(to_email, subject, body)
        return
    raise RuntimeError("Email delivery is not configured")


def _truncated_error(exc: Exception) -> str:
    return f"{type(exc).__name__}: {exc}"[:500]


async def send_outbox_row_now(outbox_id: int) -> bool:
    if not delivery_configured():
        return False

    async with AsyncSessionLocal() as db:
        row = (
            await db.execute(
                select(EmailOutbox)
                .where(
                    EmailOutbox.id == outbox_id,
                    EmailOutbox.sent_at.is_(None),
                )
                .with_for_update(skip_locked=True)
            )
        ).scalar_one_or_none()
        if row is None:
            return False

        try:
            await _send_email(row.to_email, row.subject, row.body)
        except Exception as exc:
            row.attempts = (row.attempts or 0) + 1
            row.last_error = _truncated_error(exc)
            await db.commit()
            logger.warning(
                "Email outbox row %s delivery failed (%s)",
                outbox_id,
                type(exc).__name__,
            )
            return False

        row.sent_at = datetime.now(timezone.utc)
        row.body = REDACTED_BODY
        row.last_error = None
        await db.commit()
        return True


async def drain_outbox(limit: int = 50) -> dict[str, int]:
    result = {"sent": 0, "failed": 0}
    if not delivery_configured():
        return result

    last_id = 0
    for _ in range(max(0, limit)):
        async with AsyncSessionLocal() as db:
            row = (
                await db.execute(
                    select(EmailOutbox)
                    .where(
                        EmailOutbox.sent_at.is_(None),
                        EmailOutbox.id > last_id,
                    )
                    .order_by(EmailOutbox.id)
                    .with_for_update(skip_locked=True)
                    .limit(1)
                )
            ).scalar_one_or_none()
            if row is None:
                break
            # Advance even when the row fails so it is not retried in this run.
            last_id = row.id

            try:
                await _send_email(row.to_email, row.subject, row.body)
            except Exception as exc:
                row.attempts = (row.attempts or 0) + 1
                row.last_error = _truncated_error(exc)
                await db.commit()
                result["failed"] += 1
                logger.warning(
                    "Email outbox row %s delivery failed (%s)",
                    row.id,
                    type(exc).__name__,
                )
                continue

            row.sent_at = datetime.now(timezone.utc)
            row.body = REDACTED_BODY
            row.last_error = None
            await db.commit()
            result["sent"] += 1

    return result
