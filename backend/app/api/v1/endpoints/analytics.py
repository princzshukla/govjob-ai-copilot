from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, Query, Request
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.v1.deps import optional_current_user
from app.core.database import get_db
from app.core.rate_limit import limiter
from app.models.analytics import AnalyticsEvent
from app.models.auth import User
from app.schemas.analytics import AnalyticsEventIn

router = APIRouter(prefix="/analytics", tags=["Analytics"])


@router.post("/events")
@limiter.limit("60/minute")
async def record_event(
    request: Request,
    payload: AnalyticsEventIn,
    db: AsyncSession = Depends(get_db),
    user: User | None = Depends(optional_current_user),
) -> dict:
    """Record a UTM-tagged visit or signup.

    Auth is optional: a visit is anonymous, and a signup event is attributed to
    the session cookie only after registration set it. No IP or UA is kept.
    """
    db.add(
        AnalyticsEvent(
            event_type=payload.event_type,
            visit_id=payload.visit_id,
            utm_source=payload.utm_source,
            utm_medium=payload.utm_medium,
            utm_campaign=payload.utm_campaign,
            path=payload.path,
            user_id=user.id if user else None,
        )
    )
    await db.commit()
    return {"ok": True}


@router.get("/summary")
@limiter.limit("30/minute")
async def summary(
    request: Request,
    days: int = Query(default=7, ge=1, le=90),
    db: AsyncSession = Depends(get_db),
) -> dict:
    """Aggregate visit/signup counts per UTM campaign.

    Counts only — no user ids, visit ids, IPs or paths are exposed. Useful for
    deciding which acquisition channel is actually producing signups.
    """
    since = datetime.now(timezone.utc) - timedelta(days=days)
    rows = (
        await db.execute(
            select(
                AnalyticsEvent.utm_campaign,
                AnalyticsEvent.event_type,
                func.count(AnalyticsEvent.id),
            )
            .where(AnalyticsEvent.created_at >= since)
            .group_by(AnalyticsEvent.utm_campaign, AnalyticsEvent.event_type)
        )
    ).all()

    campaigns: dict[str, dict[str, int]] = {}
    for campaign, event_type, count in rows:
        bucket = campaigns.setdefault(campaign or "(none)", {"visits": 0, "signups": 0})
        bucket["visits" if event_type == "visit" else "signups"] += count
    return {"days": days, "campaigns": campaigns}
