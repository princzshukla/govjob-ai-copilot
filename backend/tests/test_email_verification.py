"""Email OTP verification, outbox delivery, enforcement, and job runner."""
from __future__ import annotations

import asyncio
import logging
import re
from datetime import datetime, timedelta, timezone

import httpx
import pytest
from sqlalchemy import func, select, update

from app.core.config import settings
from app.core.database import AsyncSessionLocal
from app.main import app
from app.models.auth import EmailOutbox, Session, User, VerificationCode
from app.services import email_delivery, email_verification

EMAIL = "verify-student@example.com"
PASSWORD = "correct-horse-battery"

REGISTER_URL = "/api/v1/auth/register"
ME_URL = "/api/v1/auth/me"
RESEND_URL = "/api/v1/auth/verify-email/resend"
CONFIRM_URL = "/api/v1/auth/verify-email/confirm"
JOBS_RUN_URL = "/api/v1/jobs/run"


@pytest.fixture(autouse=True)
def _email_settings(monkeypatch):
    # Hermetic defaults: no real mail credentials leak in from the environment.
    monkeypatch.setattr(settings, "SMTP_HOST", "")
    monkeypatch.setattr(settings, "SMTP_PORT", 2525)
    monkeypatch.setattr(settings, "SMTP_USERNAME", "")
    monkeypatch.setattr(settings, "SMTP_PASSWORD", "")
    monkeypatch.setattr(settings, "EMAIL_FROM_EMAIL", "")
    monkeypatch.setattr(settings, "EMAIL_FROM_NAME", "RozgarBoard")
    monkeypatch.setattr(settings, "BREVO_API_KEY", "")
    monkeypatch.setattr(settings, "JOB_RUNNER_TOKEN", "")


async def _register(client, email: str = EMAIL):
    return await client.post(
        REGISTER_URL,
        json={"email": email, "password": PASSWORD, "full_name": "Student User"},
    )


def _extract_code(body: str) -> str:
    match = re.search(r"(?<!\d)(\d{6})(?!\d)", body)
    assert match is not None, "outbox body does not contain a 6-digit code"
    return match.group(1)


async def _user_id(email: str = EMAIL) -> int:
    async with AsyncSessionLocal() as db:
        user_id = await db.scalar(select(User.id).where(User.email == email))
        assert user_id is not None
        return user_id


async def _active_codes(user_id: int) -> list[VerificationCode]:
    async with AsyncSessionLocal() as db:
        return list(
            (
                await db.execute(
                    select(VerificationCode)
                    .where(
                        VerificationCode.user_id == user_id,
                        VerificationCode.purpose == email_verification.PURPOSE_EMAIL_VERIFY,
                        VerificationCode.consumed_at.is_(None),
                    )
                    .order_by(VerificationCode.id)
                )
            )
            .scalars()
            .all()
        )


async def _all_codes(user_id: int) -> list[VerificationCode]:
    async with AsyncSessionLocal() as db:
        return list(
            (
                await db.execute(
                    select(VerificationCode)
                    .where(VerificationCode.user_id == user_id)
                    .order_by(VerificationCode.id)
                )
            )
            .scalars()
            .all()
        )


async def _outbox_rows(user_id: int) -> list[EmailOutbox]:
    async with AsyncSessionLocal() as db:
        return list(
            (
                await db.execute(
                    select(EmailOutbox)
                    .where(EmailOutbox.user_id == user_id)
                    .order_by(EmailOutbox.id)
                )
            )
            .scalars()
            .all()
        )


def _client_with_cookie(token: str) -> httpx.AsyncClient:
    transport = httpx.ASGITransport(app=app)
    c = httpx.AsyncClient(transport=transport, base_url="http://testserver")
    c.cookies.set(settings.COOKIE_NAME, token)
    return c


# --------------------------------------------------------------- registration


async def test_register_creates_unverified_user_and_queued_code(client):
    resp = await _register(client)
    assert resp.status_code == 201, resp.text
    body = resp.json()
    assert body["email_verified"] is False
    lowered = resp.text.lower()
    assert "code" not in lowered
    assert "otp" not in lowered
    assert "dev_code" not in lowered

    me = await client.get(ME_URL)
    assert me.status_code == 200
    assert me.json()["email_verified"] is False
    assert "code" not in me.text.lower()

    user_id = await _user_id()
    async with AsyncSessionLocal() as db:
        user = await db.get(User, user_id)
        assert user.email_verified_at is None

    outbox = await _outbox_rows(user_id)
    assert len(outbox) == 1
    row = outbox[0]
    assert row.to_email == EMAIL
    assert row.kind == "verification_code"
    assert row.sent_at is None
    code = _extract_code(row.body)
    assert len(code) == 6 and code.isdigit()
    assert "10 minutes" in row.body

    codes = await _all_codes(user_id)
    assert len(codes) == 1
    vc = codes[0]
    assert vc.code_hash.startswith("$argon2id$")
    assert vc.code_hash != code
    assert vc.attempts == 0
    assert vc.consumed_at is None
    assert abs((vc.expires_at - vc.created_at).total_seconds() - 600) < 5


# ----------------------------------------------------------------- enforcement


async def test_unverified_business_endpoints_return_403(client):
    assert (await _register(client)).status_code == 201

    responses = {
        "patch_me": await client.patch("/api/v1/users/me", json={"full_name": "X"}),
        "patch_phone": await client.patch("/api/v1/users/me/phone", json={"phone": "9876543210"}),
        "change_password": await client.post(
            "/api/v1/users/me/change-password",
            json={"current_password": PASSWORD, "new_password": "new-horse-battery"},
        ),
        "profile": await client.get("/api/v1/users/me/profile"),
        "sync": await client.post("/api/v1/eligibility/sync-live-jobs"),
        "mastery": await client.get("/api/v1/adaptive/mastery/x"),
        "telegram": await client.get("/api/v1/notifications/telegram/status"),
    }
    for name, resp in responses.items():
        assert resp.status_code == 403, f"{name}: {resp.status_code} {resp.text}"
        assert resp.json() == {
            "code": "email_not_verified",
            "detail": "Please verify your email to continue.",
        }, name

    me = await client.get(ME_URL)
    assert me.status_code == 200
    assert me.json()["email_verified"] is False

    # Optional-auth routes treat an unverified session as a guest (no 403).
    guest_profile = await client.get("/api/v1/candidate/profile/does-not-exist")
    assert guest_profile.status_code == 404


async def test_unverified_user_can_delete_own_account_and_rows_cascade(client):
    assert (await _register(client)).status_code == 201
    user_id = await _user_id()
    assert len(await _all_codes(user_id)) == 1
    assert len(await _outbox_rows(user_id)) == 1

    resp = await client.request("DELETE", "/api/v1/users/me", json={"password": PASSWORD})
    assert resp.status_code == 204, resp.text

    async with AsyncSessionLocal() as db:
        assert await db.get(User, user_id) is None
        for model in (Session, VerificationCode, EmailOutbox):
            remaining = await db.scalar(
                select(func.count()).select_from(model).where(model.user_id == user_id)
            )
            assert remaining == 0, f"{model.__tablename__} rows survived deletion"


# ------------------------------------------------------------ confirm/verify


async def test_verify_wrong_then_correct_code(client, caplog):
    assert (await _register(client)).status_code == 201
    user_id = await _user_id()
    row = (await _outbox_rows(user_id))[0]
    code = _extract_code(row.body)
    wrong = "000000" if code != "000000" else "111111"

    bad = await client.post(CONFIRM_URL, json={"code": wrong})
    assert bad.status_code == 400
    assert bad.json()["detail"] == email_verification.INVALID_CODE_MESSAGE

    codes = await _all_codes(user_id)
    assert len(codes) == 1
    assert codes[0].attempts == 1
    assert codes[0].consumed_at is None

    with caplog.at_level(logging.INFO):
        good = await client.post(CONFIRM_URL, json={"code": code})
    assert good.status_code == 200, good.text
    assert good.json() == {"message": "Email verified"}
    assert "code" not in good.text.lower()
    assert "Email verified" in caplog.text

    async with AsyncSessionLocal() as db:
        user = await db.get(User, user_id)
        assert user.email_verified_at is not None
    codes = await _all_codes(user_id)
    assert codes[0].consumed_at is not None

    me = await client.get(ME_URL)
    assert me.json()["email_verified"] is True
    patched = await client.patch("/api/v1/users/me", json={"full_name": "Verified Name"})
    assert patched.status_code == 200, patched.text
    assert patched.json()["full_name"] == "Verified Name"

    reused = await client.post(CONFIRM_URL, json={"code": code})
    assert reused.status_code == 400
    assert reused.json()["detail"] == email_verification.INVALID_CODE_MESSAGE


async def test_invalid_code_shapes_rejected_before_argon2(client, monkeypatch):
    assert (await _register(client)).status_code == 201
    user_id = await _user_id()

    def fail_if_called(*_args, **_kwargs):
        raise AssertionError("Argon2 verification must not run for malformed codes")

    monkeypatch.setattr(email_verification, "verify_verification_code", fail_if_called)

    for bad_code in ("abcdef", "12345", "1234567", "１２３４５６"):
        resp = await client.post(CONFIRM_URL, json={"code": bad_code})
        assert resp.status_code == 400, f"{bad_code!r}: {resp.status_code} {resp.text}"
        assert resp.json()["detail"] == email_verification.INVALID_CODE_MESSAGE

    codes = await _all_codes(user_id)
    assert len(codes) == 1
    assert codes[0].attempts == 0
    assert codes[0].consumed_at is None


async def test_expired_code_is_rejected(client):
    assert (await _register(client)).status_code == 201
    user_id = await _user_id()
    code = _extract_code((await _outbox_rows(user_id))[0].body)

    async with AsyncSessionLocal() as db:
        await db.execute(
            update(VerificationCode)
            .where(VerificationCode.user_id == user_id)
            .values(expires_at=datetime.now(timezone.utc) - timedelta(minutes=1))
        )
        await db.commit()

    resp = await client.post(CONFIRM_URL, json={"code": code})
    assert resp.status_code == 400
    assert resp.json()["detail"] == email_verification.INVALID_CODE_MESSAGE
    codes = await _all_codes(user_id)
    assert codes[0].attempts == 0
    assert codes[0].consumed_at is None


async def test_five_wrong_attempts_lock_out_correct_code(client):
    assert (await _register(client)).status_code == 201
    user_id = await _user_id()
    code = _extract_code((await _outbox_rows(user_id))[0].body)

    for i in range(5):
        wrong = f"{(int(code) + i + 1) % 1_000_000:06d}"
        resp = await client.post(CONFIRM_URL, json={"code": wrong})
        assert resp.status_code == 400

    codes = await _all_codes(user_id)
    assert codes[0].attempts == 5
    assert codes[0].consumed_at is None

    correct = await client.post(CONFIRM_URL, json={"code": code})
    assert correct.status_code == 400
    assert correct.json()["detail"] == email_verification.INVALID_CODE_MESSAGE

    extra = await client.post(CONFIRM_URL, json={"code": "999999"})
    assert extra.status_code == 400
    codes = await _all_codes(user_id)
    assert codes[0].attempts == 5
    assert codes[0].consumed_at is None


async def test_resend_cooldown_replacement_and_verified_noop(client, monkeypatch):
    # Generation/hashing happens only after the cooldown gate, so the rejected
    # resend consumes no generated value.
    generated = iter(["111111", "222222"])
    monkeypatch.setattr(
        email_verification, "generate_verification_code", lambda: next(generated)
    )

    real_hash = email_verification.hash_verification_code
    hash_calls: list[str] = []

    def counting_hash(code: str) -> str:
        hash_calls.append(code)
        return real_hash(code)

    monkeypatch.setattr(email_verification, "hash_verification_code", counting_hash)

    assert (await _register(client)).status_code == 201
    assert hash_calls == ["111111"]
    user_id = await _user_id()

    immediate = await client.post(RESEND_URL)
    assert immediate.status_code == 429
    assert immediate.json()["detail"] == email_verification.RESEND_COOLDOWN_MESSAGE
    assert immediate.json()["detail"] == "Please wait 45 seconds before requesting another code."
    retry_after = immediate.headers.get("Retry-After")
    assert retry_after is not None and 1 <= int(retry_after) <= 45
    assert hash_calls == ["111111"]

    async with AsyncSessionLocal() as db:
        await db.execute(
            update(VerificationCode)
            .where(VerificationCode.user_id == user_id)
            .values(created_at=datetime.now(timezone.utc) - timedelta(seconds=60))
        )
        await db.commit()

    resent = await client.post(RESEND_URL)
    assert resent.status_code == 204, resent.text
    assert resent.content == b""
    assert hash_calls == ["111111", "222222"]

    codes = await _all_codes(user_id)
    assert len(codes) == 2
    assert codes[0].consumed_at is not None
    active = await _active_codes(user_id)
    assert len(active) == 1
    assert active[0].id == codes[1].id

    outbox = await _outbox_rows(user_id)
    assert len(outbox) == 2
    assert outbox[1].sent_at is None
    assert outbox[1].kind == "verification_code"
    assert _extract_code(outbox[1].body) == "222222"

    old_code = await client.post(CONFIRM_URL, json={"code": "111111"})
    assert old_code.status_code == 400
    assert old_code.json()["detail"] == email_verification.INVALID_CODE_MESSAGE

    new_code = await client.post(CONFIRM_URL, json={"code": "222222"})
    assert new_code.status_code == 200, new_code.text

    verified_resend = await client.post(RESEND_URL)
    assert verified_resend.status_code == 204
    assert verified_resend.content == b""
    assert len(await _outbox_rows(user_id)) == 2


# ------------------------------------------------------------ delivery / jobs


async def test_delivery_config_detection(monkeypatch):
    monkeypatch.setattr(settings, "SMTP_HOST", "")
    monkeypatch.setattr(settings, "EMAIL_FROM_EMAIL", "")
    monkeypatch.setattr(settings, "BREVO_API_KEY", "")
    assert not email_delivery.smtp_configured()
    assert not email_delivery.brevo_api_configured()
    assert not email_delivery.delivery_configured()

    monkeypatch.setattr(settings, "SMTP_HOST", "smtp.example.com")
    assert not email_delivery.smtp_configured()  # from-address still missing
    monkeypatch.setattr(settings, "EMAIL_FROM_EMAIL", "no-reply@example.com")
    assert email_delivery.smtp_configured()
    assert email_delivery.delivery_configured()

    monkeypatch.setattr(settings, "SMTP_HOST", "")
    assert not email_delivery.smtp_configured()
    assert not email_delivery.brevo_api_configured()
    monkeypatch.setattr(settings, "BREVO_API_KEY", "brevo-test-key")
    assert email_delivery.brevo_api_configured()
    assert email_delivery.delivery_configured()


async def test_send_outbox_row_now_and_drain_outbox(client, monkeypatch):
    assert (await _register(client)).status_code == 201
    user_id = await _user_id()
    rows = await _outbox_rows(user_id)
    row_id = rows[0].id

    monkeypatch.setattr(settings, "SMTP_HOST", "smtp.example.com")
    monkeypatch.setattr(settings, "EMAIL_FROM_EMAIL", "no-reply@example.com")

    sent_calls: list[str] = []

    async def fake_send_ok(to_email: str, subject: str, body: str) -> None:
        sent_calls.append(to_email)

    monkeypatch.setattr(email_delivery, "_send_email", fake_send_ok)
    assert await email_delivery.send_outbox_row_now(row_id) is True
    assert sent_calls == [EMAIL]

    async with AsyncSessionLocal() as db:
        row = await db.get(EmailOutbox, row_id)
        assert row.sent_at is not None
        assert row.body == email_delivery.REDACTED_BODY
        assert row.attempts == 0
        assert row.last_error is None

    # Second pending row: failure keeps the body and counts the attempt.
    async with AsyncSessionLocal() as db:
        row2 = EmailOutbox(
            user_id=user_id,
            to_email=EMAIL,
            subject="RozgarBoard: Your verification code",
            body="Your verification code is 654321. It expires in 10 minutes.",
            kind="verification_code",
            created_at=datetime.now(timezone.utc),
        )
        db.add(row2)
        await db.commit()
        row2_id = row2.id

    async def fake_send_fail(*_args, **_kwargs) -> None:
        raise RuntimeError("smtp unavailable")

    monkeypatch.setattr(email_delivery, "_send_email", fake_send_fail)
    assert await email_delivery.send_outbox_row_now(row2_id) is False

    async with AsyncSessionLocal() as db:
        row2 = await db.get(EmailOutbox, row2_id)
        assert row2.sent_at is None
        assert row2.attempts == 1
        assert row2.last_error
        assert row2.last_error.startswith("RuntimeError:")
        assert "654321" in row2.body

    monkeypatch.setattr(email_delivery, "_send_email", fake_send_ok)
    result = await email_delivery.drain_outbox()
    assert result == {"sent": 1, "failed": 0}

    async with AsyncSessionLocal() as db:
        row2 = await db.get(EmailOutbox, row2_id)
        assert row2.sent_at is not None
        assert row2.body == email_delivery.REDACTED_BODY
        assert row2.last_error is None


async def test_outbox_stub_when_unconfigured(client):
    assert (await _register(client)).status_code == 201
    user_id = await _user_id()
    row_id = (await _outbox_rows(user_id))[0].id

    assert await email_delivery.send_outbox_row_now(row_id) is False
    assert await email_delivery.drain_outbox() == {"sent": 0, "failed": 0}

    async with AsyncSessionLocal() as db:
        row = await db.get(EmailOutbox, row_id)
        assert row.sent_at is None
        assert _extract_code(row.body)


async def test_jobs_run_endpoint_token_and_drain(client, monkeypatch):
    # Empty configured token hides the endpoint entirely.
    assert (await client.post(JOBS_RUN_URL)).status_code == 404

    monkeypatch.setattr(settings, "JOB_RUNNER_TOKEN", "job-secret-token")
    assert (await client.post(JOBS_RUN_URL)).status_code == 401
    assert (
        await client.post(
            JOBS_RUN_URL, headers={"Authorization": "Bearer wrong-token"}
        )
    ).status_code == 401
    assert (
        await client.post(JOBS_RUN_URL, headers={"Authorization": "Basic job-secret-token"})
    ).status_code == 401

    ok = await client.post(
        JOBS_RUN_URL, headers={"Authorization": "Bearer job-secret-token"}
    )
    assert ok.status_code == 200, ok.text
    assert ok.json() == {"ok": True, "sent": 0, "failed": 0}

    async def fake_drain() -> dict[str, int]:
        return {"sent": 3, "failed": 1}

    monkeypatch.setattr(email_delivery, "drain_outbox", fake_drain)
    ok2 = await client.post(
        JOBS_RUN_URL, headers={"Authorization": "Bearer job-secret-token"}
    )
    assert ok2.status_code == 200
    assert ok2.json() == {"ok": True, "sent": 3, "failed": 1}


# ----------------------------------------------------------------- concurrency


async def test_concurrent_confirm_same_code_one_wins(client):
    assert (await _register(client)).status_code == 201
    user_id = await _user_id()
    code = _extract_code((await _outbox_rows(user_id))[0].body)
    token = client.cookies.get(settings.COOKIE_NAME)
    assert token

    async with _client_with_cookie(token) as c1, _client_with_cookie(token) as c2:
        r1, r2 = await asyncio.gather(
            c1.post(CONFIRM_URL, json={"code": code}),
            c2.post(CONFIRM_URL, json={"code": code}),
        )

    assert sorted([r1.status_code, r2.status_code]) == [200, 400], (
        r1.status_code,
        r1.text,
        r2.status_code,
        r2.text,
    )
    active = await _active_codes(user_id)
    assert active == []


async def test_concurrent_resend_after_cooldown_one_wins(client):
    assert (await _register(client)).status_code == 201
    user_id = await _user_id()
    token = client.cookies.get(settings.COOKIE_NAME)
    assert token

    async with AsyncSessionLocal() as db:
        await db.execute(
            update(VerificationCode)
            .where(VerificationCode.user_id == user_id)
            .values(created_at=datetime.now(timezone.utc) - timedelta(seconds=60))
        )
        await db.commit()

    async with _client_with_cookie(token) as c1, _client_with_cookie(token) as c2:
        r1, r2 = await asyncio.gather(c1.post(RESEND_URL), c2.post(RESEND_URL))

    statuses = sorted([r1.status_code, r2.status_code])
    assert statuses == [204, 429], (
        r1.status_code,
        r1.text,
        r2.status_code,
        r2.text,
    )
    limited = r1 if r1.status_code == 429 else r2
    assert limited.json()["detail"] == email_verification.RESEND_COOLDOWN_MESSAGE
    assert "Retry-After" in limited.headers

    codes = await _all_codes(user_id)
    assert len(codes) == 2
    assert codes[0].consumed_at is not None
    active = await _active_codes(user_id)
    assert len(active) == 1
    assert len(await _outbox_rows(user_id)) == 2


async def test_concurrent_resend_and_confirm_old_code(client):
    assert (await _register(client)).status_code == 201
    user_id = await _user_id()
    old_code = _extract_code((await _outbox_rows(user_id))[0].body)
    token = client.cookies.get(settings.COOKIE_NAME)
    assert token

    async with AsyncSessionLocal() as db:
        await db.execute(
            update(VerificationCode)
            .where(VerificationCode.user_id == user_id)
            .values(created_at=datetime.now(timezone.utc) - timedelta(seconds=60))
        )
        await db.commit()

    async with _client_with_cookie(token) as c1, _client_with_cookie(token) as c2:
        resend, confirm = await asyncio.gather(
            c1.post(RESEND_URL),
            c2.post(CONFIRM_URL, json={"code": old_code}),
        )

    assert resend.status_code == 204, (resend.status_code, resend.text)
    assert confirm.status_code in (200, 400), (confirm.status_code, confirm.text)
    assert resend.status_code < 500 and confirm.status_code < 500
    active = await _active_codes(user_id)
    assert len(active) <= 1


# ------------------------------------------------------ production config gate


async def test_production_requires_email_delivery_config(client, monkeypatch):
    # Existing unverified user registered in test env, then production gate.
    assert (await _register(client)).status_code == 201
    monkeypatch.setattr(settings, "ENVIRONMENT", "production")

    resend = await client.post(RESEND_URL)
    assert resend.status_code == 503
    assert resend.json()["detail"] == "Email delivery is not configured."

    blocked = await _register(client, email="prod-blocked@example.com")
    assert blocked.status_code == 503
    assert blocked.json()["detail"] == "Email delivery is not configured."
    async with AsyncSessionLocal() as db:
        assert (
            await db.scalar(select(User.id).where(User.email == "prod-blocked@example.com"))
        ) is None

    async def fake_send_ok(*_args, **_kwargs) -> None:
        return None

    monkeypatch.setattr(email_delivery, "_send_email", fake_send_ok)
    monkeypatch.setattr(settings, "SMTP_HOST", "localhost")
    monkeypatch.setattr(settings, "EMAIL_FROM_EMAIL", "no-reply@example.com")

    allowed = await _register(client, email="prod-allowed@example.com")
    assert allowed.status_code == 201, allowed.text
    assert allowed.json()["email_verified"] is False


# --------------------------------------------------------------- rate limiting


async def test_verify_endpoint_rate_limit_per_user(client):
    assert (await _register(client)).status_code == 201

    for i in range(10):
        resp = await client.post(CONFIRM_URL, json={"code": "abcdef"})
        assert resp.status_code == 400, f"request {i + 1}: {resp.status_code} {resp.text}"

    blocked = await client.post(CONFIRM_URL, json={"code": "abcdef"})
    assert blocked.status_code == 429, blocked.text
