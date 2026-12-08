"""SQLAlchemy ORM models for FIND AI."""

from __future__ import annotations

import uuid
from datetime import datetime, timezone

from sqlalchemy import (
    Boolean,
    Column,
    DateTime,
    Float,
    ForeignKey,
    Integer,
    LargeBinary,
    String,
    Text,
)
from sqlalchemy.orm import relationship

from app.database import Base


def _utcnow():
    return datetime.now(timezone.utc)


def _new_uuid():
    return str(uuid.uuid4())


# ─── MissingPerson ────────────────────────────────────────────

class MissingPerson(Base):
    __tablename__ = "missing_persons"

    id = Column(String(36), primary_key=True, default=_new_uuid)
    case_id = Column(String(20), unique=True, nullable=False, index=True)
    name = Column(String(200), nullable=False)
    age = Column(Integer, nullable=True)
    gender = Column(String(20), nullable=True)
    guardian_name = Column(String(200), nullable=True)
    guardian_contact = Column(String(200), nullable=True)
    city = Column(String(200), nullable=True)
    last_seen_location = Column(String(500), nullable=True)
    latitude = Column(Float, nullable=True)
    longitude = Column(Float, nullable=True)
    last_seen_time = Column(DateTime, nullable=True)
    description = Column(Text, nullable=True)
    photo_url = Column(String(500), nullable=True)
    face_embedding = Column(LargeBinary, nullable=True)
    status = Column(String(30), nullable=False, default="MISSING")
    created_at = Column(DateTime, default=_utcnow)
    updated_at = Column(DateTime, default=_utcnow, onupdate=_utcnow)

    # Citizen (public complaint) fields — filed without an account via CNIC + phone
    tracking_id = Column(String(30), unique=True, nullable=True, index=True)
    cnic = Column(String(13), nullable=True, index=True)
    complainant_name = Column(String(200), nullable=True)
    complainant_father_name = Column(String(200), nullable=True)
    complainant_phone = Column(String(20), nullable=True, index=True)
    complainant_email = Column(String(255), nullable=True)
    source = Column(String(20), nullable=False, default="ACCOUNT")  # ACCOUNT | PUBLIC

    # Relationships
    matches = relationship("Match", back_populates="missing_person", foreign_keys="Match.missing_person_id")
    camera_alerts = relationship("CameraAlert", back_populates="missing_person")
    reported_by = Column(String(36), ForeignKey("users.id"), nullable=True)
    reporter = relationship("User", back_populates="missing_reports", foreign_keys=[reported_by])


# ─── FoundPerson ──────────────────────────────────────────────

class FoundPerson(Base):
    __tablename__ = "found_persons"

    id = Column(String(36), primary_key=True, default=_new_uuid)
    age_estimate = Column(Integer, nullable=True)
    gender = Column(String(20), nullable=True)
    found_location = Column(String(500), nullable=True)
    latitude = Column(Float, nullable=True)
    longitude = Column(Float, nullable=True)
    found_time = Column(DateTime, nullable=True)
    description = Column(Text, nullable=True)
    photo_url = Column(String(500), nullable=True)
    face_embedding = Column(LargeBinary, nullable=True)
    status = Column(String(30), nullable=False, default="PENDING")
    created_at = Column(DateTime, default=_utcnow)

    # Citizen (public complaint) fields — filed without an account via CNIC + phone
    tracking_id = Column(String(30), unique=True, nullable=True, index=True)
    cnic = Column(String(13), nullable=True, index=True)
    complainant_name = Column(String(200), nullable=True)
    complainant_father_name = Column(String(200), nullable=True)
    complainant_phone = Column(String(20), nullable=True, index=True)
    complainant_email = Column(String(255), nullable=True)
    source = Column(String(20), nullable=False, default="ACCOUNT")  # ACCOUNT | PUBLIC

    # Relationships
    matches = relationship("Match", back_populates="found_person")
    reported_by = Column(String(36), ForeignKey("users.id"), nullable=True)
    reporter = relationship("User", back_populates="found_reports", foreign_keys=[reported_by])


# ─── Camera ───────────────────────────────────────────────────

class Camera(Base):
    __tablename__ = "cameras"

    id = Column(String(36), primary_key=True, default=_new_uuid)
    camera_name = Column(String(200), nullable=False)
    location = Column(String(500), nullable=True)
    latitude = Column(Float, nullable=True)
    longitude = Column(Float, nullable=True)
    status = Column(String(30), nullable=False, default="OFFLINE")
    source_type = Column(String(20), nullable=False, default="SIMULATED")
    video_source = Column(String(500), nullable=True)
    created_at = Column(DateTime, default=_utcnow)

    # Relationships
    alerts = relationship("CameraAlert", back_populates="camera")
    matches = relationship("Match", back_populates="camera")


# ─── Match ────────────────────────────────────────────────────

class Match(Base):
    __tablename__ = "matches"

    id = Column(String(36), primary_key=True, default=_new_uuid)
    missing_person_id = Column(String(36), ForeignKey("missing_persons.id"), nullable=False, index=True)
    found_person_id = Column(String(36), ForeignKey("found_persons.id"), nullable=True)
    camera_id = Column(String(36), ForeignKey("cameras.id"), nullable=True)
    face_similarity = Column(Float, nullable=True)
    age_score = Column(Float, nullable=True)
    gender_score = Column(Float, nullable=True)
    location_score = Column(Float, nullable=True)
    overall_match_score = Column(Float, nullable=True)
    status = Column(String(30), nullable=False, default="POTENTIAL")
    created_at = Column(DateTime, default=_utcnow)

    # Relationships
    missing_person = relationship("MissingPerson", back_populates="matches", foreign_keys=[missing_person_id])
    found_person = relationship("FoundPerson", back_populates="matches")
    camera = relationship("Camera", back_populates="matches")
    verification_logs = relationship("VerificationLog", back_populates="match")


# ─── CameraAlert ──────────────────────────────────────────────

class CameraAlert(Base):
    __tablename__ = "camera_alerts"

    id = Column(String(36), primary_key=True, default=_new_uuid)
    camera_id = Column(String(36), ForeignKey("cameras.id"), nullable=False, index=True)
    missing_person_id = Column(String(36), ForeignKey("missing_persons.id"), nullable=False)
    snapshot_url = Column(String(500), nullable=True)
    similarity_score = Column(Float, nullable=True)
    latitude = Column(Float, nullable=True)
    longitude = Column(Float, nullable=True)
    detected_at = Column(DateTime, default=_utcnow)
    status = Column(String(30), nullable=False, default="NEW")

    # Relationships
    camera = relationship("Camera", back_populates="alerts")
    missing_person = relationship("MissingPerson", back_populates="camera_alerts")


# ─── VerificationLog ─────────────────────────────────────────

class VerificationLog(Base):
    __tablename__ = "verification_logs"

    id = Column(String(36), primary_key=True, default=_new_uuid)
    match_id = Column(String(36), ForeignKey("matches.id"), nullable=False, index=True)
    action = Column(String(50), nullable=False)  # "VERIFIED" | "REJECTED"
    verified_by = Column(String(200), nullable=True)
    notes = Column(Text, nullable=True)
    timestamp = Column(DateTime, default=_utcnow)

    # Relationships
    match = relationship("Match", back_populates="verification_logs")


# ─── Notification ─────────────────────────────────────────────

class Notification(Base):
    __tablename__ = "notifications"

    id = Column(String(36), primary_key=True, default=_new_uuid)
    user_id = Column(String(36), ForeignKey("users.id"), nullable=True)
    type = Column(String(50), nullable=False)  # "ALERT" | "MATCH" | "VERIFICATION" | "SYSTEM"
    title = Column(String(300), nullable=False)
    message = Column(Text, nullable=True)
    reference_id = Column(String(36), nullable=True)  # alert_id, match_id, etc.
    read = Column(Boolean, nullable=False, default=False)
    created_at = Column(DateTime, default=_utcnow)

    user = relationship("User", back_populates="notifications")


# ─── AuditLog ─────────────────────────────────────────────────

class AuditLog(Base):
    """Who changed what, and when — for case edits/deletes and camera changes."""
    __tablename__ = "audit_logs"

    id = Column(String(36), primary_key=True, default=_new_uuid)
    actor_id = Column(String(36), nullable=True, index=True)
    actor_email = Column(String(255), nullable=True)
    action = Column(String(50), nullable=False)        # e.g. MISSING_UPDATE, MISSING_DELETE
    entity_type = Column(String(50), nullable=False)   # e.g. missing_person, camera
    entity_id = Column(String(36), nullable=True, index=True)
    details = Column(Text, nullable=True)              # JSON of changed fields
    timestamp = Column(DateTime, default=_utcnow, index=True)


# ─── LiveDetection ────────────────────────────────────────────

class LiveDetection(Base):
    """Stores live camera face detection results."""
    __tablename__ = "live_detections"

    id = Column(String(36), primary_key=True, default=_new_uuid)
    snapshot_url = Column(String(500), nullable=True)
    face_detected = Column(Boolean, nullable=False, default=False)
    matched_missing_person_id = Column(String(36), ForeignKey("missing_persons.id"), nullable=True)
    face_similarity = Column(Float, nullable=True)
    age_score = Column(Float, nullable=True)
    gender_score = Column(Float, nullable=True)
    location_score = Column(Float, nullable=True)
    overall_match_score = Column(Float, nullable=True)
    detected_by = Column(String(36), ForeignKey("users.id"), nullable=True)
    detected_at = Column(DateTime, default=_utcnow)

    matched_person = relationship("MissingPerson")
    detector = relationship("User", back_populates="live_detections")
