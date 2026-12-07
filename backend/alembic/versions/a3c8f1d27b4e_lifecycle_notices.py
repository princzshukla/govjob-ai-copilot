"""lifecycle notices table (results & answer keys)

Revision ID: a3c8f1d27b4e
Revises: f7a9c1b3d5e2
Create Date: 2026-12-07

Phase 1 of the exam-lifecycle rollout: post-application stage notices
(results, answer keys) in one table keyed by ``kind`` — deliberately apart
from ``exam_notifications`` and ``admit_cards`` (different semantics and
expiry windows). Nothing existing is altered.
"""

from typing import Sequence, Union

import sqlalchemy as sa

from alembic import op

# revision identifiers, used by Alembic.
revision: str = "a3c8f1d27b4e"
down_revision: Union[str, Sequence[str], None] = "f7a9c1b3d5e2"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "lifecycle_notices",
        sa.Column("id", sa.String(36), primary_key=True),
        sa.Column("kind", sa.String(20), nullable=False),
        sa.Column("exam_id", sa.String(36), nullable=True),
        sa.Column("title", sa.String(255), nullable=False),
        sa.Column("organizing_body", sa.String(100), nullable=False),
        sa.Column("exam_name", sa.String(255), nullable=True),
        sa.Column("stage_label", sa.String(100), nullable=True),
        sa.Column("link_kind", sa.String(20), nullable=False, server_default="notice_page"),
        sa.Column("notification_date", sa.Date(), nullable=True),
        sa.Column("event_date", sa.Date(), nullable=True),
        sa.Column("official_url", sa.Text(), nullable=True),
        sa.Column("source_url", sa.Text(), nullable=True),
        sa.Column("last_checked_at", sa.Date(), nullable=True),
        sa.Column("is_active", sa.Boolean(), nullable=False, server_default=sa.true()),
        sa.Column("link_fail_count", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("link_health_note", sa.Text(), nullable=True),
    )
    op.create_index("ix_lifecycle_notices_kind_active", "lifecycle_notices", ["kind", "is_active"])
    op.create_index("ix_lifecycle_notices_exam_id", "lifecycle_notices", ["exam_id"])


def downgrade() -> None:
    op.drop_index("ix_lifecycle_notices_exam_id", table_name="lifecycle_notices")
    op.drop_index("ix_lifecycle_notices_kind_active", table_name="lifecycle_notices")
    op.drop_table("lifecycle_notices")
