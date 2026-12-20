"""Scheduled job-runner endpoints (shared-secret authenticated)."""
from __future__ import annotations

import secrets

from fastapi import APIRouter, HTTPException, Request, status

from app.core.config import settings
from app.services import email_delivery

router = APIRouter(prefix="/jobs", tags=["Jobs"])


@router.post("/run")
async def run_scheduled_jobs(request: Request) -> dict:
    expected = settings.JOB_RUNNER_TOKEN
    if not expected:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Not found")

    authorization = request.headers.get("authorization", "")
    prefix = "Bearer "
    provided = authorization[len(prefix):] if authorization.startswith(prefix) else ""
    if not provided or not secrets.compare_digest(
        provided.encode("utf-8"), expected.encode("utf-8")
    ):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED, detail="Not authenticated"
        )

    result = await email_delivery.drain_outbox()
    return {"ok": True, **result}
