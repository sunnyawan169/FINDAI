"""Re-export all ORM models so they are discovered by Base.metadata."""

from app.models.models import (
    AuditLog,
    Camera,
    CameraAlert,
    FoundPerson,
    LiveDetection,
    Match,
    MissingPerson,
    Notification,
    VerificationLog,
)
from app.models.user import User

__all__ = [
    "User",
    "MissingPerson",
    "FoundPerson",
    "Camera",
    "Match",
    "CameraAlert",
    "VerificationLog",
    "Notification",
    "LiveDetection",
    "AuditLog",
]
