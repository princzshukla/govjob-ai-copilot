# app/models/lifecycle_notice.py
from datetime import date
from typing import Optional

from sqlalchemy import Boolean, Date, Index, Integer, String, Text, text
from sqlalchemy.orm import Mapped, mapped_column

from app.models.exam import Base


class LifecycleNotice(Base):
    """A post-application stage notice: a declared result or an answer key.

    Phase 1 of the exam-lifecycle rollout (docs/COMPETITOR-PLAN-SARKARI-RESULT.md).
    Deliberately a separate table from ``exam_notifications`` (no eligibility,
    no application window) and from ``admit_cards`` (different expiry: results
    stay searched for months; answer keys for weeks). ``kind`` distinguishes
    the two sections behind one table so listing/detail/timeline code is shared.

    ``official_url`` is only ever the board's own link captured from its
    notice (result/scorecard portal, notice PDF, or notice page) — never
    constructed, never a third-party copy. ``exam_id`` optionally links the
    notice to its ``exam_notifications`` row so the job page can render the
    full journey Application → Admit Card → Answer Key → Result; NULL when
    the parent cycle is not (yet) on file.
    """

    __tablename__ = "lifecycle_notices"
    __table_args__ = (
        Index("ix_lifecycle_notices_kind_active", "kind", "is_active"),
        Index("ix_lifecycle_notices_exam_id", "exam_id"),
    )

    id: Mapped[str] = mapped_column(String(36), primary_key=True)
    # result | answer_key
    kind: Mapped[str] = mapped_column(String(20), nullable=False)
    # exam_notifications.id when the parent application cycle is on file.
    exam_id: Mapped[Optional[str]] = mapped_column(String(36), nullable=True)

    title: Mapped[str] = mapped_column(String(255), nullable=False)
    organizing_body: Mapped[str] = mapped_column(String(100), nullable=False)
    exam_name: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    # Human stage label, e.g. "Mains Result", "Final Result", "Score Card",
    # "Answer Key", "Revised Answer Key" — shown verbatim, never invented.
    stage_label: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    # notice_pdf | notice_page | candidate_portal — what official_url is.
    link_kind: Mapped[str] = mapped_column(String(20), default="notice_page", server_default="notice_page", nullable=False)

    notification_date: Mapped[Optional[date]] = mapped_column(Date, nullable=True)
    # Kind-specific secondary date when the board publishes one (e.g. the
    # last date for objections on an answer key). NULL = not published.
    event_date: Mapped[Optional[date]] = mapped_column(Date, nullable=True)

    official_url: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    source_url: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    last_checked_at: Mapped[Optional[date]] = mapped_column(Date, nullable=True)

    is_active: Mapped[bool] = mapped_column(Boolean, default=True, server_default=text("true"))

    # Link-health bookkeeping, mirroring admit_cards (weekly sweep flips
    # confirmed 404/410 rows inactive and records why here).
    link_fail_count: Mapped[int] = mapped_column(Integer, default=0, server_default="0", nullable=False)
    link_health_note: Mapped[str | None] = mapped_column(Text, nullable=True)
