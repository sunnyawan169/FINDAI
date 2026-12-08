"""Pydantic schemas for request/response validation."""

from __future__ import annotations

from datetime import datetime
from typing import List, Optional

from pydantic import BaseModel, ConfigDict, Field


# ─── Missing Person ───────────────────────────────────────────

class MissingPersonCreate(BaseModel):
    name: str = Field(..., max_length=200)
    age: Optional[int] = None
    gender: Optional[str] = None
    guardian_name: Optional[str] = None
    guardian_contact: Optional[str] = None
    city: Optional[str] = None
    last_seen_location: Optional[str] = None
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    last_seen_time: Optional[datetime] = None
    description: Optional[str] = None


class MissingPersonUpdate(BaseModel):
    name: Optional[str] = None
    age: Optional[int] = None
    gender: Optional[str] = None
    guardian_name: Optional[str] = None
    guardian_contact: Optional[str] = None
    city: Optional[str] = None
    last_seen_location: Optional[str] = None
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    last_seen_time: Optional[datetime] = None
    description: Optional[str] = None
    status: Optional[str] = None


class MissingPersonResponse(BaseModel):
    id: str
    case_id: str
    name: str
    age: Optional[int] = None
    gender: Optional[str] = None
    guardian_name: Optional[str] = None
    city: Optional[str] = None
    last_seen_location: Optional[str] = None
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    last_seen_time: Optional[datetime] = None
    description: Optional[str] = None
    photo_url: Optional[str] = None
    status: str
    has_embedding: bool = False
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None

    class Config:
        from_attributes = True


# ─── Found Person ─────────────────────────────────────────────

class FoundPersonCreate(BaseModel):
    age_estimate: Optional[int] = None
    gender: Optional[str] = None
    found_location: Optional[str] = None
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    found_time: Optional[datetime] = None
    description: Optional[str] = None


class FoundPersonResponse(BaseModel):
    id: str
    age_estimate: Optional[int] = None
    gender: Optional[str] = None
    found_location: Optional[str] = None
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    found_time: Optional[datetime] = None
    description: Optional[str] = None
    photo_url: Optional[str] = None
    status: str
    has_embedding: bool = False
    created_at: Optional[datetime] = None

    class Config:
        from_attributes = True


# ─── Camera ───────────────────────────────────────────────────

class CameraCreate(BaseModel):
    camera_name: str = Field(..., max_length=200)
    location: Optional[str] = None
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    source_type: str = "SIMULATED"
    video_source: Optional[str] = None


class CameraResponse(BaseModel):
    id: str
    camera_name: str
    location: Optional[str] = None
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    status: str
    source_type: str
    video_source: Optional[str] = None
    created_at: Optional[datetime] = None

    class Config:
        from_attributes = True


# ─── Match ────────────────────────────────────────────────────

class MatchResponse(BaseModel):
    id: str
    missing_person_id: str
    found_person_id: Optional[str] = None
    camera_id: Optional[str] = None
    face_similarity: Optional[float] = None
    age_score: Optional[float] = None
    gender_score: Optional[float] = None
    location_score: Optional[float] = None
    overall_match_score: Optional[float] = None
    status: str
    created_at: Optional[datetime] = None
    # Nested data for display
    missing_person: Optional[MissingPersonResponse] = None
    found_person: Optional[FoundPersonResponse] = None
    camera: Optional[CameraResponse] = None

    class Config:
        from_attributes = True


# ─── Camera Alert ─────────────────────────────────────────────

class CameraAlertResponse(BaseModel):
    id: str
    camera_id: str
    missing_person_id: str
    snapshot_url: Optional[str] = None
    similarity_score: Optional[float] = None
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    detected_at: Optional[datetime] = None
    status: str
    # Nested
    camera: Optional[CameraResponse] = None
    missing_person: Optional[MissingPersonResponse] = None

    class Config:
        from_attributes = True


# ─── Verification ─────────────────────────────────────────────

class VerificationRequest(BaseModel):
    verified_by: str = "System User"
    notes: Optional[str] = None


class VerificationLogResponse(BaseModel):
    id: str
    match_id: str
    action: str
    verified_by: Optional[str] = None
    notes: Optional[str] = None
    timestamp: Optional[datetime] = None

    class Config:
        from_attributes = True


# ─── Notification ─────────────────────────────────────────────

class NotificationResponse(BaseModel):
    id: str
    type: str
    title: str
    message: Optional[str] = None
    reference_id: Optional[str] = None
    read: bool
    created_at: Optional[datetime] = None

    class Config:
        from_attributes = True


# ─── Dashboard ────────────────────────────────────────────────

class DashboardStats(BaseModel):
    total_missing: int = 0
    total_found: int = 0
    potential_matches: int = 0
    verified_matches: int = 0
    active_cameras: int = 0
    active_alerts: int = 0
    resolved_cases: int = 0


# ─── AI ───────────────────────────────────────────────────────

class AIRequest(BaseModel):
    case_id: str
    request_type: str = "summary"  # "summary" | "priority" | "checklist" | "explain"


class AIResponse(BaseModel):
    model_config = ConfigDict(protected_namespaces=())

    case_id: str
    request_type: str
    content: str
    model_used: Optional[str] = None
    error: Optional[str] = None


# ─── Generic ──────────────────────────────────────────────────

class MessageResponse(BaseModel):
    success: bool = True
    message: str = ""
    data: Optional[dict] = None


class ErrorResponse(BaseModel):
    success: bool = False
    message: str = ""
    detail: Optional[str] = None
