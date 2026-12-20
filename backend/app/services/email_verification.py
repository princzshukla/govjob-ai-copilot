"""Email OTP issuance and verification.

Codes are 6 ASCII digits, Argon2-hashed at rest, valid for 10 minutes, and
limited to 5 failed attempts. A per-user Postgres advisory transaction lock
serialises resend/confirm so concurrent requests cannot double-spend a code or
race the single-active-code partial unique index.
"""
from __future__ import annotations

import hashlib
import logging
import math
from datetime import datetime, timedelta, timezone

from sqlalchemy import func, select, text, update
from starlette.concurrency import run_in_threadpool

from app.core.config import settings
from app.core.security import (
    generate_verification_code,
    hash_verification_code,
    verify_verification_code,
)
from app.models.auth import EmailOutbox, User, VerificationCode

logger = logging.getLogger(__name__)

PURPOSE_EMAIL_VERIFY = "email_verify"
CODE_TTL_MINUTES = 10
RESEND_COOLDOWN_SECONDS = 45
MAX_ATTEMPTS = 5
INVALID_CODE_MESSAGE = "That code is invalid or has expired."
RESEND_COOLDOWN_MESSAGE = "Please wait 45 seconds before requesting another code."


class InvalidVerificationCode(Exception):
    def __init__(self, message: str = INVALID_CODE_MESSAGE):
        super().__init__(message)


class ResendCooldownActive(Exception):
    def __init__(self, retry_after_seconds: int):
        self.retry_after_seconds = retry_after_seconds
        super().__init__(RESEND_COOLDOWN_MESSAGE)


def advisory_lock_key(user_id: int) -> int:
    digest = hashlib.blake2b(
        f"verification-codes:{user_id}".encode(), digest_size=8
    ).digest()
    return int.from_bytes(digest, "big", signed=True)


def _as_utc(value: datetime) -> datetime:
    return value if value.tzinfo is not None else value.replace(tzinfo=timezone.utc)


async def _acquire_user_lock(db, user_id: int) -> None:
    await db.execute(
        text("SELECT pg_advisory_xact_lock(:key)"),
        {"key": advisory_lock_key(user_id)},
    )


def _from_name() -> str:
    return (settings.EMAIL_FROM_NAME or "RozgarBoard").strip() or "RozgarBoard"


async def issue_email_verification_code(
    db, user: User, *, recipient_email: str | None = None
) -> int:
    now = datetime.now(timezone.utc)

    await _acquire_user_lock(db, user.id)

    latest_created_at = await db.scalar(
        select(func.max(VerificationCode.created_at)).where(
            VerificationCode.user_id == user.id,
            VerificationCode.purpose == PURPOSE_EMAIL_VERIFY,
        )
    )
    if latest_created_at is not None:
        elapsed = (now - _as_utc(latest_created_at)).total_seconds()
        if elapsed < RESEND_COOLDOWN_SECONDS:
            remaining = RESEND_COOLDOWN_SECONDS - elapsed
            # rollback, not just commit, releases the xact-level advisory lock.
            await db.rollback()
            raise ResendCooldownActive(max(1, math.ceil(remaining)))

    # Generate and hash only after the cooldown gate so a rejected resend does
    # no Argon2 work and consumes no generated code.
    code = generate_verification_code()
    code_hash = await run_in_threadpool(hash_verification_code, code)

    # Consume any active code before inserting the replacement (one-active
    # partial unique index).
    await db.execute(
        update(VerificationCode)
        .where(
            VerificationCode.user_id == user.id,
            VerificationCode.purpose == PURPOSE_EMAIL_VERIFY,
            VerificationCode.consumed_at.is_(None),
        )
        .values(consumed_at=now)
    )

    brand = _from_name()
    subject = f"{brand}: Your verification code"
    body = (
        f"Your {brand} verification code is {code}.\n\n"
        f"This code expires in {CODE_TTL_MINUTES} minutes. "
        "If you did not request this code, you can ignore this email."
    )

    db.add(
        VerificationCode(
            user_id=user.id,
            purpose=PURPOSE_EMAIL_VERIFY,
            code_hash=code_hash,
            expires_at=now + timedelta(minutes=CODE_TTL_MINUTES),
            created_at=now,
        )
    )
    outbox = EmailOutbox(
        user_id=user.id,
        to_email=recipient_email or user.email,
        subject=subject,
        body=body,
        kind="verification_code",
        created_at=now,
    )
    db.add(outbox)
    await db.commit()
    return outbox.id


async def verify_email_code(db, user: User, raw_code: str) -> None:
    if not isinstance(raw_code, str):
        raise InvalidVerificationCode()
    code = raw_code.strip()
    if len(code) != 6 or not code.isascii() or not code.isdigit():
        raise InvalidVerificationCode()

    now = datetime.now(timezone.utc)
    await _acquire_user_lock(db, user.id)

    row = (
        await db.execute(
            select(VerificationCode)
            .where(
                VerificationCode.user_id == user.id,
                VerificationCode.purpose == PURPOSE_EMAIL_VERIFY,
                VerificationCode.consumed_at.is_(None),
            )
            .order_by(VerificationCode.created_at.desc(), VerificationCode.id.desc())
            .limit(1)
            .with_for_update()
        )
    ).scalar_one_or_none()

    if (
        row is None
        or _as_utc(row.expires_at) <= now
        or row.attempts >= MAX_ATTEMPTS
    ):
        await db.rollback()
        raise InvalidVerificationCode()

    matched = await run_in_threadpool(
        verify_verification_code, row.code_hash, code
    )
    if not matched:
        await db.execute(
            update(VerificationCode)
            .where(
                VerificationCode.id == row.id,
                VerificationCode.attempts < MAX_ATTEMPTS,
            )
            .values(attempts=VerificationCode.attempts + 1)
        )
        # Commit before raising so the attempt counter survives the error path.
        await db.commit()
        raise InvalidVerificationCode()

    consumed_id = await db.scalar(
        update(VerificationCode)
        .where(
            VerificationCode.id == row.id,
            VerificationCode.consumed_at.is_(None),
        )
        .values(consumed_at=now)
        .returning(VerificationCode.id)
    )
    if consumed_id is None:
        await db.rollback()
        raise InvalidVerificationCode()

    if user.email_verified_at is None:
        user.email_verified_at = now
    await db.commit()
    logger.info("Email verified for user_id=%s", user.id)
