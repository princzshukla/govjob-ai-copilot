"""email verification codes and email outbox

Revision ID: e9b4c7a1d2f6
Revises: a3c8f1d27b4e
Create Date: 2026-12-20

Foundation for Brevo email OTP verification: ``verification_codes`` stores
Argon2-hashed short-lived codes (at most one active code per user+purpose),
and ``email_outbox`` queues outgoing mail for the scheduled job runner.
Nothing existing is altered.
"""

from typing import Sequence, Union

import sqlalchemy as sa

from alembic import op

# revision identifiers, used by Alembic.
revision: str = "e9b4c7a1d2f6"
down_revision: Union[str, Sequence[str], None] = "a3c8f1d27b4e"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "verification_codes",
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("user_id", sa.Integer(), nullable=False),
        sa.Column("purpose", sa.String(length=32), nullable=False),
        sa.Column("code_hash", sa.String(length=255), nullable=False),
        sa.Column("expires_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("consumed_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("attempts", sa.Integer(), nullable=False, server_default="0"),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.ForeignKeyConstraint(
            ["user_id"],
            ["users.id"],
            name="fk_verification_codes_user_id",
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(
        "ix_verification_codes_user_purpose_created",
        "verification_codes",
        ["user_id", "purpose", "created_at"],
    )
    op.create_index(
        "ix_verification_codes_expires_at",
        "verification_codes",
        ["expires_at"],
    )
    op.create_index(
        "uq_verification_codes_one_active",
        "verification_codes",
        ["user_id", "purpose"],
        unique=True,
        postgresql_where=sa.text("consumed_at IS NULL"),
    )

    op.create_table(
        "email_outbox",
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("user_id", sa.Integer(), nullable=True),
        sa.Column("to_email", sa.String(length=255), nullable=False),
        sa.Column("subject", sa.String(length=255), nullable=False),
        sa.Column("body", sa.Text(), nullable=False),
        sa.Column("kind", sa.String(length=32), nullable=False),
        sa.Column("sent_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("attempts", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("last_error", sa.Text(), nullable=True),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.ForeignKeyConstraint(
            ["user_id"],
            ["users.id"],
            name="fk_email_outbox_user_id",
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(
        "ix_email_outbox_pending",
        "email_outbox",
        ["sent_at", "created_at"],
    )


def downgrade() -> None:
    op.drop_index("ix_email_outbox_pending", table_name="email_outbox")
    op.drop_table("email_outbox")
    op.drop_index("uq_verification_codes_one_active", table_name="verification_codes")
    op.drop_index("ix_verification_codes_expires_at", table_name="verification_codes")
    op.drop_index(
        "ix_verification_codes_user_purpose_created", table_name="verification_codes"
    )
    op.drop_table("verification_codes")
