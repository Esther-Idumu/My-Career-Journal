from datetime import datetime
from uuid import UUID

from sqlalchemy import (
    BigInteger,
    CheckConstraint,
    ForeignKey,
    Index,
    String,
    UniqueConstraint,
)
from sqlalchemy.orm import Mapped, mapped_column

from ..database.base import Base, Editable, Record, color_check, now


class User(Record, Base):
    __tablename__ = "users"
    email: Mapped[str] = mapped_column(String(254), unique=True)
    password_hash: Mapped[bytes]
    salt: Mapped[bytes]
    is_active: Mapped[bool] = mapped_column(default=True)
    email_verified_at: Mapped[datetime | None]
    last_login_at: Mapped[datetime | None]
    updated_at: Mapped[datetime] = mapped_column(default=now, onupdate=now)
    legacy_id: Mapped[int | None] = mapped_column(unique=True)
    __table_args__ = (CheckConstraint("email=lower(trim(email))"),)


class LoginSession(Record, Base):
    __tablename__ = "user_sessions"
    user_id: Mapped[UUID] = mapped_column(ForeignKey("users.id"), index=True)
    token_hash: Mapped[bytes] = mapped_column(unique=True)
    expires_at: Mapped[datetime] = mapped_column(index=True)
    last_used_at: Mapped[datetime | None]
    revoked_at: Mapped[datetime | None]


class Preference(Editable, Base):
    __tablename__ = "user_preferences"
    user_id: Mapped[UUID] = mapped_column(ForeignKey("users.id"), primary_key=True)
    theme_mode: Mapped[str] = mapped_column(default="light")
    accent_color: Mapped[str] = mapped_column(default="#173967")
    calendar_scene: Mapped[str] = mapped_column(default="Desk")
    calendar_palette: Mapped[str] = mapped_column(default="Peach")
    timezone: Mapped[str] = mapped_column(default="UTC")
    created_at: Mapped[datetime] = mapped_column(default=now)
    __table_args__ = (
        color_check("accent_color"),
        CheckConstraint("theme_mode IN ('light','dark')"),
    )


class RecentColor(Record, Base):
    __tablename__ = "recent_colors"
    user_id: Mapped[UUID] = mapped_column(ForeignKey("users.id"))
    color: Mapped[str]
    last_used_at: Mapped[datetime] = mapped_column(default=now)
    __table_args__ = (
        UniqueConstraint("user_id", "color"),
        color_check("color"),
        Index("recent_order", "user_id", "last_used_at"),
    )


class RateLimit(Base):
    __tablename__ = "rate_limits"
    key: Mapped[bytes] = mapped_column(primary_key=True)
    hits: Mapped[int]
    expires: Mapped[int] = mapped_column(BigInteger, index=True)
