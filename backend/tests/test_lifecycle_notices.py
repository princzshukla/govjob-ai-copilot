"""Lifecycle notices (results & answer keys) — Phase 1 listing/detail API.

``status=open`` (default) = active rows announced within 180 days, newest
first, optionally filtered by kind / parent exam. ``status=all`` includes
inactive and expired rows so detail URLs stay permanent.
"""
from datetime import date, timedelta

import pytest
from sqlalchemy import delete

from app.core.database import AsyncSessionLocal
from app.core.timeutils import today_ist
from app.models.lifecycle_notice import LifecycleNotice

LIST_URL = "/api/v1/lifecycle-notices"

_IDS = ("lc-test-result-1", "lc-test-answer-1", "lc-test-old-1", "lc-test-inactive-1")


async def _cleanup():
    async with AsyncSessionLocal() as db:
        await db.execute(delete(LifecycleNotice).where(LifecycleNotice.id.in_(_IDS)))
        await db.commit()


@pytest.fixture
async def seeded_notices():
    await _cleanup()
    today = today_ist()
    rows = [
        LifecycleNotice(
            id="lc-test-result-1",
            kind="result",
            exam_id="ssc-chsl-12th",
            title="SSC CHSL Tier-I Result 2026",
            organizing_body="Staff Selection Commission (SSC)",
            exam_name="SSC CHSL 2026",
            stage_label="Tier-I Result",
            notification_date=today - timedelta(days=2),
            official_url="https://ssc.gov.in/results/chsl",
            source_url="https://ssc.gov.in",
        ),
        LifecycleNotice(
            id="lc-test-answer-1",
            kind="answer_key",
            exam_id="ssc-chsl-12th",
            title="SSC CHSL Tier-I Answer Key 2026",
            organizing_body="Staff Selection Commission (SSC)",
            exam_name="SSC CHSL 2026",
            stage_label="Answer Key",
            notification_date=today - timedelta(days=5),
            event_date=today + timedelta(days=3),
            official_url="https://ssc.gov.in/answer-key/chsl",
            source_url="https://ssc.gov.in",
        ),
        LifecycleNotice(
            id="lc-test-old-1",
            kind="result",
            exam_id="ssc-chsl-12th",
            title="SSC CHSL Final Result 2025",
            organizing_body="Staff Selection Commission (SSC)",
            notification_date=today - timedelta(days=400),
            official_url="https://ssc.gov.in/results/chsl-2025",
            source_url="https://ssc.gov.in",
        ),
        LifecycleNotice(
            id="lc-test-inactive-1",
            kind="result",
            exam_id=None,
            title="Withdrawn Result Notice",
            organizing_body="Test Board",
            notification_date=today - timedelta(days=1),
            official_url="https://example.gov.in/withdrawn",
            source_url="https://example.gov.in",
            is_active=False,
        ),
    ]
    async with AsyncSessionLocal() as db:
        db.add_all(rows)
        await db.commit()
    yield
    await _cleanup()


async def test_open_listing_filters_kind_and_window(client, seeded_notices):
    body = (await client.get(LIST_URL, params={"kind": "result"})).json()
    ids = {n["id"] for n in body["notices"]}
    assert "lc-test-result-1" in ids
    assert "lc-test-old-1" not in ids  # outside the 180-day open window
    assert "lc-test-inactive-1" not in ids
    assert "lc-test-answer-1" not in ids


async def test_open_listing_filters_by_exam_id(client, seeded_notices):
    body = (await client.get(LIST_URL, params={"exam_id": "ssc-chsl-12th"})).json()
    kinds = {n["kind"] for n in body["notices"]}
    assert kinds == {"result", "answer_key"}


async def test_all_status_includes_inactive_and_expired(client, seeded_notices):
    body = (await client.get(LIST_URL, params={"status": "all"})).json()
    ids = {n["id"] for n in body["notices"]}
    assert set(_IDS) <= ids


async def test_listing_newest_first(client, seeded_notices):
    body = (await client.get(LIST_URL, params={"exam_id": "ssc-chsl-12th", "status": "all"})).json()
    dates = [n["notification_date"] for n in body["notices"] if n["id"] in _IDS]
    assert dates == sorted(dates, reverse=True)


async def test_get_by_key_and_404(client, seeded_notices):
    from app.core.seo import slug_for

    key = slug_for("SSC CHSL Tier-I Result 2026", "lc-test-result-1")
    resp = await client.get(f"{LIST_URL}/{key}")
    assert resp.status_code == 200, resp.text
    assert resp.json()["kind"] == "result"

    missing = await client.get(f"{LIST_URL}/no-such-notice-xyz")
    assert missing.status_code == 404


async def test_listing_never_serves_relative_urls(client, seeded_notices):
    # A legacy row with a scraped /cdn-cgi/ link must be nulled at output.
    from sqlalchemy import select

    async with AsyncSessionLocal() as db:
        row = (
            await db.execute(
                select(LifecycleNotice).where(LifecycleNotice.id == "lc-test-inactive-1")
            )
        ).scalar_one()
        row.official_url = "/cdn-cgi/l/email-protection#0d6c6960"
        await db.commit()
    body = (await client.get(LIST_URL, params={"status": "all"})).json()
    legacy = next(n for n in body["notices"] if n["id"] == "lc-test-inactive-1")
    assert legacy["official_url"] is None
