"""Dashboard statistics endpoint."""

from __future__ import annotations

from fastapi import APIRouter, Depends
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.models import Camera, CameraAlert, FoundPerson, Match, MissingPerson
from app.services.auth_service import get_current_user

router = APIRouter(prefix="/api/dashboard", tags=["Dashboard"])


@router.get("/stats")
def get_stats(db: Session = Depends(get_db), user=Depends(get_current_user)):
    total_missing = db.query(func.count(MissingPerson.id)).scalar() or 0
    total_found = db.query(func.count(FoundPerson.id)).scalar() or 0
    potential_matches = db.query(func.count(Match.id)).filter(Match.status == "POTENTIAL").scalar() or 0
    verified_matches = db.query(func.count(Match.id)).filter(Match.status == "VERIFIED").scalar() or 0
    active_cameras = db.query(func.count(Camera.id)).filter(Camera.status.in_(["PROCESSING", "IDLE"])).scalar() or 0
    active_alerts = db.query(func.count(CameraAlert.id)).filter(CameraAlert.status.in_(["NEW", "UNDER_REVIEW"])).scalar() or 0
    resolved_cases = db.query(func.count(MissingPerson.id)).filter(MissingPerson.status == "RESOLVED").scalar() or 0

    return {
        "total_missing": total_missing,
        "total_found": total_found,
        "potential_matches": potential_matches,
        "verified_matches": verified_matches,
        "active_cameras": active_cameras,
        "active_alerts": active_alerts,
        "resolved_cases": resolved_cases,
    }
