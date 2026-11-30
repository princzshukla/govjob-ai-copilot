"""first-party acquisition events

Revision ID: f7a9c1b3d5e2
Revises: 9d4e2f7a1c60
Create Date: 2026-11-30 19:45:00.000000

Stores anonymous, UTM-tagged visits and the signup that follows, joined by a
browser-generated visit id. No IP or user agent is collected.
"""

from typing import Sequence, Union

import sqlalchemy as sa

from alembic import op

revision: str = "f7a9c1b3d5e2"
down_revision: Union[str, Sequence[str], None] = "9d4e2f7a1c60"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "analytics_events",
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("event_type", sa.String(length=16), nullable=False),
        sa.Column("visit_id", sa.String(length=64), nullable=False),
        sa.Column("utm_source", sa.String(length=128), nullable=True),
        sa.Column("utm_medium", sa.String(length=128), nullable=True),
        sa.Column("utm_campaign", sa.String(length=128), nullable=True),
        sa.Column("path", sa.String(length=512), nullable=True),
        sa.Column(
            "user_id",
            sa.Integer(),
            sa.ForeignKey("users.id", ondelete="SET NULL"),
            nullable=True,
        ),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_analytics_events_visit_id", "analytics_events", ["visit_id"])
    op.create_index("ix_analytics_events_created_at", "analytics_events", ["created_at"])


def downgrade() -> None:
    op.drop_index("ix_analytics_events_created_at", table_name="analytics_events")
    op.drop_index("ix_analytics_events_visit_id", table_name="analytics_events")
    op.drop_table("analytics_events")
