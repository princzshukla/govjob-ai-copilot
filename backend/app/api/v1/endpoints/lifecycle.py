# app/api/v1/endpoints/lifecycle.py
"""Lifecycle notices — results & answer keys (post-application stages).

Read-only listing/detail over ``lifecycle_notices``, mirroring admit cards:
``status=open`` (default) returns active rows from the last 180 days (results
stay searched long after declaration; answer keys for weeks), newest first.
``status=all`` returns every row including inactive/expired ones — used by
the prerenderer so detail URLs stay permanent instead of becoming 404s.
"""
from datetime import timedelta

from fastapi import APIRouter, Depends, HTTPException, Query, Response
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.caching import set_public_cache
from app.core.database import get_db
from app.core.seed import _absolute_http_url
from app.core.seo import id_prefix_from_slug
from app.core.timeutils import today_ist
from app.models.lifecycle_notice import LifecycleNotice

router = APIRouter(prefix="/lifecycle-notices", tags=["Lifecycle Notices"])

# How long a declared result stays on the open listings. Answer keys are
# checked for weeks; results (scorecards/merit lists) for months.
OPEN_WINDOW_DAYS = 180


def _notice_item(notice: LifecycleNotice) -> dict:
    item = {c.name: getattr(notice, c.name) for c in LifecycleNotice.__table__.columns}
    # Output-only backstop (same rationale as /eligibility/exams): a stored
    # relative/non-http link must never reach the UI.
    for field in ("official_url", "source_url"):
        item[field] = _absolute_http_url(item.get(field))
    return item


@router.get("")
async def list_lifecycle_notices(
    response: Response,
    db: AsyncSession = Depends(get_db),
    kind: str | None = Query(default=None, pattern="^(result|answer_key)$"),
    exam_id: str | None = Query(default=None),
    status: str = Query(default="open", pattern="^(open|all)$"),
):
    """List lifecycle notices, newest first.

    ``status=open`` = active rows announced within the last 180 days (or with
    no announcement date on file). ``exam_id`` restricts to one parent exam
    cycle — the job detail page's journey timeline uses this.
    """
    stmt = select(LifecycleNotice)
    if kind:
        stmt = stmt.where(LifecycleNotice.kind == kind)
    if exam_id:
        stmt = stmt.where(LifecycleNotice.exam_id == exam_id)
    if status == "open":
        cutoff = today_ist() - timedelta(days=OPEN_WINDOW_DAYS)
        stmt = stmt.where(
            LifecycleNotice.is_active.is_(True),
            (LifecycleNotice.notification_date >= cutoff)
            | (LifecycleNotice.notification_date.is_(None)),
        )
    stmt = stmt.order_by(
        LifecycleNotice.notification_date.desc().nulls_last(),
        LifecycleNotice.last_checked_at.desc().nulls_last(),
    )
    notices = list((await db.execute(stmt)).scalars().all())
    set_public_cache(response)
    return {"total": len(notices), "notices": [_notice_item(n) for n in notices]}


@router.get("/{key}")
async def get_lifecycle_notice_by_key(
    key: str,
    response: Response,
    db: AsyncSession = Depends(get_db),
):
    """One lifecycle notice by its public URL key (either kind)."""
    prefix = id_prefix_from_slug(key)
    if prefix is None:
        raise HTTPException(status_code=404, detail="Notice not found")
    normalised_id = func.replace(
        func.replace(func.lower(LifecycleNotice.id), "-", ""), "_", ""
    )
    row = (
        await db.execute(select(LifecycleNotice).where(normalised_id == prefix))
    ).scalars().first()
    if row is None:
        raise HTTPException(status_code=404, detail="Notice not found")
    set_public_cache(response)
    return _notice_item(row)
