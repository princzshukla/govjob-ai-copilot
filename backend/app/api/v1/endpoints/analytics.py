from fastapi import APIRouter, Depends, Request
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
