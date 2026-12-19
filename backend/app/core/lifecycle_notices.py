"""Seed + approved-discovery overlay for lifecycle notices (results/answer keys).

Mirrors app/core/admit_cards.py: a curated base list in code plus an
admin-approved JSON overlay appended at runtime. The base list ships EMPTY
on purpose — a result/answer-key row is only ever created from a verified
board notice (official link captured, dates as published), never invented
to fill a listing page. Pipeline-ingested notices (Phase 1b) write rows
directly to the table; this module owns only the seed path.
"""
import json
import logging
import os
from datetime import date
from pathlib import Path

logger = logging.getLogger(__name__)

_BASE_SEED_LIFECYCLE_NOTICES: list[dict] = []

APPROVED_LIFECYCLE_SEED_PATH = Path(
    os.environ.get("LIFECYCLE_SEED_OVERLAY")
    or Path(__file__).with_name("approved_lifecycle_notices.json")
)

_NOTICE_DATE_FIELDS = ("notification_date", "event_date", "last_checked_at")
_NOTICE_URL_FIELDS = ("official_url", "source_url")
_VALID_KINDS = ("result", "answer_key")


def load_approved_lifecycle_notices() -> list[dict]:
    """Load the overlay, dropping any row whose URLs are not absolute http(s).

    Aggregator-scraped links have burned us before (/cdn-cgi/ e-mail links
    stored as apply_url) — reuse the seed sanitizer so a lifecycle row can
    never carry a relative or protected-e-mail link either.
    """
    from app.core.seed import _absolute_http_url

    try:
        data = json.loads(APPROVED_LIFECYCLE_SEED_PATH.read_text(encoding="utf-8"))
        if not isinstance(data, list):
            return []
        notices: list[dict] = []
        for notice in data:
            if not isinstance(notice, dict) or notice.get("kind") not in _VALID_KINDS:
                continue
            for field in _NOTICE_DATE_FIELDS:
                if isinstance(notice.get(field), str):
                    notice[field] = date.fromisoformat(notice[field])
            for field in _NOTICE_URL_FIELDS:
                if field in notice:
                    notice[field] = _absolute_http_url(notice.get(field))
            notices.append(notice)
        return notices
    except (FileNotFoundError, json.JSONDecodeError, OSError, ValueError):
        return []


def record_approved_lifecycle_notice(item: dict) -> dict:
    """Append an approved lifecycle notice to the overlay (id/url dedup)."""
    from app.core.seed import _absolute_http_url

    if item.get("kind") not in _VALID_KINDS:
        raise ValueError(f"lifecycle notice kind must be one of {_VALID_KINDS}")
    if len(item.get("id") or "") > 36:
        raise ValueError("notice id must be <= 36 characters (lifecycle_notices.id)")
    existing = load_approved_lifecycle_notices()
    official_url = item.get("official_url") or item.get("source_url")
    if any(
        notice.get("id") == item.get("id")
        or ((notice.get("official_url") or notice.get("source_url")) == official_url and official_url)
        for notice in existing + _BASE_SEED_LIFECYCLE_NOTICES
    ):
        raise ValueError("lifecycle notice duplicates an existing seed id or official URL")
    serializable = {
        key: (value.isoformat() if isinstance(value, date)
              else sorted(value) if isinstance(value, set) else value)
        for key, value in item.items()
    }
    for field in _NOTICE_URL_FIELDS:
        if field in serializable:
            serializable[field] = _absolute_http_url(serializable[field])
    existing.append(serializable)
    APPROVED_LIFECYCLE_SEED_PATH.parent.mkdir(parents=True, exist_ok=True)
    tmp = APPROVED_LIFECYCLE_SEED_PATH.with_suffix(".json.tmp")
    tmp.write_text(
        json.dumps(existing, indent=2, ensure_ascii=False,
                   default=lambda value: value.isoformat() if isinstance(value, date) else value),
        encoding="utf-8",
    )
    os.replace(tmp, APPROVED_LIFECYCLE_SEED_PATH)
    refresh_approved_lifecycle_notices()
    return item


def refresh_approved_lifecycle_notices() -> None:
    approved = load_approved_lifecycle_notices()
    known = {notice["id"] for notice in SEED_LIFECYCLE_NOTICES}
    for item in approved:
        if item.get("id") not in known:
            SEED_LIFECYCLE_NOTICES.append(item)
            known.add(item["id"])


SEED_LIFECYCLE_NOTICES: list[dict] = (
    _BASE_SEED_LIFECYCLE_NOTICES + load_approved_lifecycle_notices()
)

for _seed_notice in SEED_LIFECYCLE_NOTICES:
    _seed_notice.setdefault("link_kind", "notice_page")
    _seed_notice.setdefault("exam_id", None)
    _seed_notice.setdefault("stage_label", None)
    _seed_notice.setdefault("event_date", None)
    _seed_notice.setdefault("last_checked_at", date.today())

# Fields the seed file may refresh on existing rows (provenance only —
# titles/kind/exam linkage are content and are never overwritten).
_REFRESHABLE_FIELDS = (
    "exam_name",
    "stage_label",
    "notification_date",
    "event_date",
    "official_url",
    "source_url",
    "last_checked_at",
    "link_kind",
)


async def upsert_lifecycle_notices(db) -> int:
    """Insert missing seed lifecycle notices; refresh provenance on existing
    rows. Returns the number of rows inserted."""
    from sqlalchemy import select

    from app.models.lifecycle_notice import LifecycleNotice

    existing = {
        row.id: row
        for row in (await db.execute(select(LifecycleNotice))).scalars().all()
    }
    inserted = 0
    refreshed = 0
    for item in SEED_LIFECYCLE_NOTICES:
        row = existing.get(item["id"])
        if row is None:
            db.add(LifecycleNotice(**item))
            inserted += 1
            continue
        changed = False
        for field in _REFRESHABLE_FIELDS:
            if field not in item:
                continue
            value = item.get(field)
            if value != getattr(row, field):
                setattr(row, field, value)
                changed = True
        if changed:
            refreshed += 1
    if inserted or refreshed:
        await db.commit()
    if refreshed:
        logger.info("refreshed provenance for %d lifecycle notice rows", refreshed)
    return inserted
