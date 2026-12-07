"""Startup seed hook: idempotent upsert of SEED_EXAMS.

Whatever the current state of exam_notifications, the hook inserts only the
missing rows; existing rows (edited/retired by admins) are preserved.
"""
import pytest

from app.core.timeutils import today_ist
from sqlalchemy import delete, func, select

from app.core.database import AsyncSessionLocal
from app.core.seed import (
    REACTIVATE_JOB_IDS,
    SEED_EXAMS,
    _absolute_http_url,
    restore_inactive_seeded_jobs,
    upsert_seed_exams,
)
from app.models.exam import ExamNotification


@pytest.fixture
async def db():
    async with AsyncSessionLocal() as session:
        yield session


async def test_upsert_inserts_missing_rows_only(db):
    target = SEED_EXAMS[0]["id"]
    await db.execute(delete(ExamNotification).where(ExamNotification.id == target))
    await db.commit()

    first = await upsert_seed_exams(db)
    assert first >= 1

    count = (
        await db.execute(select(func.count()).select_from(ExamNotification).where(ExamNotification.id == target))
    ).scalar_one()
    assert count == 1

    second = await upsert_seed_exams(db)
    assert second == 0


async def test_upsert_never_overwrites_existing_rows(db):
    victim = SEED_EXAMS[1]
    exam = (
        await db.execute(select(ExamNotification).where(ExamNotification.id == victim["id"]))
    ).scalar_one_or_none()
    if exam is None:
        await upsert_seed_exams(db)
        exam = (
            await db.execute(select(ExamNotification).where(ExamNotification.id == victim["id"]))
        ).scalar_one()
    exam.organizing_body = "EDITED BY ADMIN"
    await db.commit()

    inserted = await upsert_seed_exams(db)
    assert inserted == 0  # nothing missing → nothing inserted

    await db.refresh(exam)
    assert exam.organizing_body == "EDITED BY ADMIN"


async def test_upsert_refreshes_allows_final_year_only_when_seed_states_it(db):
    """UP Police SI Advt 25/2026 §2.7: appearing candidates are not eligible.

    The seed states `allows_final_year=False` for that row, so the refresh
    must reach the existing DB row. Rows whose seed dict does not state the
    field must keep whatever value they already have (never nulled out).
    """
    upsi_id = "up-police-si-2026-1668"
    seed_row = next(e for e in SEED_EXAMS if e["id"] == upsi_id)
    assert seed_row["allows_final_year"] is False  # notification §2.7 note (i)
    exam = (
        await db.execute(select(ExamNotification).where(ExamNotification.id == upsi_id))
    ).scalar_one_or_none()
    if exam is None:
        await upsert_seed_exams(db)
        exam = (
            await db.execute(select(ExamNotification).where(ExamNotification.id == upsi_id))
        ).scalar_one()
    exam.allows_final_year = None
    await db.commit()

    await upsert_seed_exams(db)
    await db.refresh(exam)
    assert exam.allows_final_year is False

    # A row whose seed dict does not state the field keeps its stored value.
    unstated = next(e for e in SEED_EXAMS if "allows_final_year" not in e)
    other = (
        await db.execute(select(ExamNotification).where(ExamNotification.id == unstated["id"]))
    ).scalar_one()
    other.allows_final_year = True
    await db.commit()
    await upsert_seed_exams(db)
    await db.refresh(other)
    assert other.allows_final_year is True


async def test_restore_reactivates_only_allowlisted_open_jobs(db):
    target_id = next(iter(REACTIVATE_JOB_IDS))
    target = (
        await db.execute(select(ExamNotification).where(ExamNotification.id == target_id))
    ).scalar_one_or_none()
    if target is None:
        await upsert_seed_exams(db)
        target = (
            await db.execute(select(ExamNotification).where(ExamNotification.id == target_id))
        ).scalar_one()

    target.is_active = False
    target.application_deadline = today_ist()
    target.last_checked_at = today_ist()
    # A non-allowlisted row must not be touched even when it is inactive/open.
    other = (
        await db.execute(
            select(ExamNotification).where(
                ExamNotification.id.not_in(REACTIVATE_JOB_IDS),
                ExamNotification.is_active.is_(True),
            ).limit(1)
        )
    ).scalar_one()
    other_id = other.id
    other.is_active = False
    other.application_deadline = today_ist()
    await db.commit()

    restored = await restore_inactive_seeded_jobs(db)
    assert restored >= 1

    await db.refresh(target)
    assert target.is_active is True
    assert target.last_checked_at is None

    await db.refresh(other)
    assert other.is_active is False

    # Idempotent: nothing left to restore on a second call.
    assert await restore_inactive_seeded_jobs(db) == 0

    target.is_active = False
    other.is_active = True
    await db.commit()


def test_absolute_http_url_drops_scraped_non_portal_links():
    # Regression: aggregator pages carry Cloudflare-protected contact
    # e-mails (/cdn-cgi/l/email-protection#…) that were stored as apply_url
    # and rendered as broken same-origin Apply buttons.
    assert _absolute_http_url("/cdn-cgi/l/email-protection#0d6c6960") is None
    assert _absolute_http_url("https://example.gov.in/cdn-cgi/l/email-protection#abc") is None
    assert _absolute_http_url("http://localhost/apply") is None
    assert _absolute_http_url("not-a-url") is None
    assert _absolute_http_url(None) is None
    assert _absolute_http_url("https://ibpsreg.ibps.in/") == "https://ibpsreg.ibps.in/"
    assert _absolute_http_url(" https://ssc.gov.in/home/apply ") == "https://ssc.gov.in/home/apply"


def test_approved_discovery_seed_urls_are_absolute_http():
    for exam in SEED_EXAMS:
        for field in ("apply_url", "official_pdf_url", "source_url"):
            value = exam.get(field)
            assert value is None or value.startswith(("http://", "https://")), (exam["id"], field, value)
