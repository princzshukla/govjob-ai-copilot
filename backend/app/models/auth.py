from datetime import datetime

from sqlalchemy import (
    DateTime,
    ForeignKey,
    Index,
    Integer,
    String,
    Text,
    UniqueConstraint,
    func,
    text,
)
from sqlalchemy.orm import Mapped, mapped_column

from app.models.exam import Base


class User(Base):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    # Stored trimmed and lowercased; unique constraint is the race-safe guard.
    email: Mapped[str] = mapped_column(String(255), nullable=False, unique=True)
    # NULL for Google-only accounts — they have no password to verify. Password
    # login handles NULL by verifying against a dummy hash (constant work, same
    # generic 401), so it cannot leak whether an account is federated.
    password_hash: Mapped[str | None] = mapped_column(String(255), nullable=True)
    # Google's `sub` claim: the stable, never-reused account identifier. Email
    # is NOT safe as an identity key (it can change), so this is the link.
    google_sub: Mapped[str | None] = mapped_column(String(255), nullable=True)
    # Optional until Phase 3 makes full_name mandatory at registration.
    full_name: Mapped[str | None] = mapped_column(String(120), nullable=True)
    # E.164 normalized in Phase 3; nullable because phone is optional.
    phone: Mapped[str | None] = mapped_column(String(20), nullable=True)
    email_verified_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    phone_verified_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
        onupdate=func.now(),
    )

    __table_args__ = (
        # Explicit names so autogenerate/downgrade can reference the constraints.
        UniqueConstraint("phone", name="uq_users_phone"),
        UniqueConstraint("google_sub", name="uq_users_google_sub"),
    )

    @property
    def has_password(self) -> bool:
        """False for Google-only accounts (used by the UI and the API)."""
        return self.password_hash is not None

    @property
    def email_verified(self) -> bool:
        return self.email_verified_at is not None


class Session(Base):
    __tablename__ = "sessions"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    # Only the SHA-256 hex digest of the cookie token is stored, never the token.
    token_hash: Mapped[str] = mapped_column(String(64), nullable=False)
    user_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)

    __table_args__ = (
        Index("ix_sessions_token_hash", "token_hash", unique=True),
        Index("ix_sessions_expires_at", "expires_at"),
    )


class VerificationCode(Base):
    """Short-lived OTP proof sent to a user's email (Argon2-hashed at rest)."""

    __tablename__ = "verification_codes"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    user_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey(
            "users.id", ondelete="CASCADE", name="fk_verification_codes_user_id"
        ),
        nullable=False,
    )
    purpose: Mapped[str] = mapped_column(String(32), nullable=False)
    code_hash: Mapped[str] = mapped_column(String(255), nullable=False)
    expires_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False
    )
    consumed_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    attempts: Mapped[int] = mapped_column(Integer, nullable=False, server_default="0")
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )

    __table_args__ = (
        Index(
            "ix_verification_codes_user_purpose_created",
            "user_id",
            "purpose",
            "created_at",
        ),
        Index("ix_verification_codes_expires_at", "expires_at"),
        # At most one unconsumed code per user+purpose; requesting a new code
        # must replace (consume) the old one instead of leaving several valid.
        Index(
            "uq_verification_codes_one_active",
            "user_id",
            "purpose",
            unique=True,
            postgresql_where=text("consumed_at IS NULL"),
        ),
    )


class EmailOutbox(Base):
    """Queued transactional email drained by the scheduled job runner."""

    __tablename__ = "email_outbox"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    user_id: Mapped[int | None] = mapped_column(
        Integer,
        ForeignKey("users.id", ondelete="CASCADE", name="fk_email_outbox_user_id"),
        nullable=True,
    )
    to_email: Mapped[str] = mapped_column(String(255), nullable=False)
    subject: Mapped[str] = mapped_column(String(255), nullable=False)
    body: Mapped[str] = mapped_column(Text, nullable=False)
    kind: Mapped[str] = mapped_column(String(32), nullable=False)
    sent_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    attempts: Mapped[int] = mapped_column(Integer, nullable=False, server_default="0")
    last_error: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )

    __table_args__ = (
        Index("ix_email_outbox_pending", "sent_at", "created_at"),
    )
