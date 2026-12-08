"""User model for authentication and role-based access control."""

from __future__ import annotations

import uuid
from datetime import datetime, timezone

from sqlalchemy import Boolean, Column, DateTime, Integer, String, Text
from sqlalchemy.orm import relationship

from app.database import Base


def _utcnow():
    return datetime.now(timezone.utc)


def _new_uuid():
    return str(uuid.uuid4())


class User(Base):
    __tablename__ = "users"

    id = Column(String(36), primary_key=True, default=_new_uuid)
    email = Column(String(255), unique=True, nullable=False, index=True)
    name = Column(String(200), nullable=False)
    password_hash = Column(String(255), nullable=False)
    role = Column(String(20), nullable=False, default="USER")  # USER | ADMIN | SUPER_ADMIN
    approval_status = Column(String(20), nullable=False, default="APPROVED")  # PENDING | APPROVED | REJECTED
    cnic = Column(String(13), nullable=True)
    phone = Column(String(30), nullable=True)
    bio = Column(Text, nullable=True)
    avatar_url = Column(String(500), nullable=True)
    is_active = Column(Boolean, nullable=False, default=True)
    created_at = Column(DateTime, default=_utcnow)
    updated_at = Column(DateTime, default=_utcnow, onupdate=_utcnow)

    # Relationships
    missing_reports = relationship("MissingPerson", back_populates="reporter", foreign_keys="MissingPerson.reported_by")
    found_reports = relationship("FoundPerson", back_populates="reporter", foreign_keys="FoundPerson.reported_by")
    notifications = relationship("Notification", back_populates="user")
    live_detections = relationship("LiveDetection", back_populates="detector")


class PasswordResetOtp(Base):
    """Single-use 6-digit codes emailed for password resets (short TTL)."""

    __tablename__ = "password_reset_otps"

    id = Column(String(36), primary_key=True, default=_new_uuid)
    email = Column(String(255), nullable=False, index=True)
    otp_hash = Column(String(255), nullable=False)  # bcrypt hash, never plaintext
    attempts = Column(Integer, nullable=False, default=0)
    expires_at = Column(DateTime, nullable=False)
    used_at = Column(DateTime, nullable=True)
    created_at = Column(DateTime, default=_utcnow)
