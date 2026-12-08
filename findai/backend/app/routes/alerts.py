"""Alert routes — list, detail, dismiss."""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session, joinedload

from app.database import get_db
from app.models.models import CameraAlert
from app.models.user import User
from app.services.auth_service import get_current_user, require_admin
from app.services.notification_service import create_notification

router = APIRouter(prefix="/api/alerts", tags=["Alerts"])


@router.get("")
def list_alerts(status: str | None = None, skip: int = 0, limit: int = 50, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    limit = max(1, min(limit, 200))
    q = db.query(CameraAlert).options(
        joinedload(CameraAlert.camera),
        joinedload(CameraAlert.missing_person),
    )
    if status:
        q = q.filter(CameraAlert.status == status.upper())
    alerts = q.order_by(CameraAlert.detected_at.desc()).offset(skip).limit(limit).all()
    return [
        {
            "id": a.id,
            "camera_id": a.camera_id,
            "missing_person_id": a.missing_person_id,
            "snapshot_url": a.snapshot_url,
            "similarity_score": a.similarity_score,
            "latitude": a.latitude,
            "longitude": a.longitude,
            "detected_at": a.detected_at,
            "status": a.status,
            "camera": {
                "id": a.camera.id,
                "camera_name": a.camera.camera_name,
                "location": a.camera.location,
            } if a.camera else None,
            "missing_person": {
                "id": a.missing_person.id,
                "case_id": a.missing_person.case_id,
                "name": a.missing_person.name,
                "photo_url": a.missing_person.photo_url,
                "status": a.missing_person.status,
            } if a.missing_person else None,
        }
        for a in alerts
    ]


@router.get("/{alert_id}")
def get_alert(alert_id: str, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    a = db.query(CameraAlert).options(
        joinedload(CameraAlert.camera),
        joinedload(CameraAlert.missing_person),
    ).filter(CameraAlert.id == alert_id).first()
    if not a:
        raise HTTPException(status_code=404, detail="Alert not found.")
    return {
        "id": a.id,
        "camera_id": a.camera_id,
        "missing_person_id": a.missing_person_id,
        "snapshot_url": a.snapshot_url,
        "similarity_score": a.similarity_score,
        "latitude": a.latitude,
        "longitude": a.longitude,
        "detected_at": a.detected_at,
        "status": a.status,
        "camera": {
            "id": a.camera.id,
            "camera_name": a.camera.camera_name,
            "location": a.camera.location,
        } if a.camera else None,
        "missing_person": {
            "id": a.missing_person.id,
            "case_id": a.missing_person.case_id,
            "name": a.missing_person.name,
            "age": a.missing_person.age,
            "gender": a.missing_person.gender,
            "photo_url": a.missing_person.photo_url,
            "status": a.missing_person.status,
        } if a.missing_person else None,
    }


@router.post("/{alert_id}/dismiss")
def dismiss_alert(alert_id: str, db: Session = Depends(get_db), admin: User = Depends(require_admin)):
    """Dismiss a camera alert — ADMIN-ONLY moderation action."""
    a = db.query(CameraAlert).filter(CameraAlert.id == alert_id).first()
    if not a:
        raise HTTPException(status_code=404, detail="Alert not found.")
    a.status = "DISMISSED"
    db.commit()
    return {"success": True, "message": "Alert dismissed."}


@router.post("/{alert_id}/verify")
def verify_alert(alert_id: str, db: Session = Depends(get_db), admin: User = Depends(require_admin)):
    """Verify a camera alert — ADMIN-ONLY. Users cannot self-verify sightings."""
    a = db.query(CameraAlert).filter(CameraAlert.id == alert_id).first()
    if not a:
        raise HTTPException(status_code=404, detail="Alert not found.")
    a.status = "VERIFIED"

    # Inform the family that a camera sighting of their case was confirmed
    mp = a.missing_person
    if mp and mp.reported_by:
        camera_where = a.camera.location if a.camera else "a monitored location"
        create_notification(
            db,
            type="ALERT",
            title=f"Camera Sighting Confirmed — {mp.name} ({mp.case_id})",
            message=(
                f"An administrator confirmed a camera sighting of your missing person case "
                f"{mp.case_id} ({mp.name}) at {camera_where}. "
                f"Similarity: {(a.similarity_score or 0) * 100:.1f}%. "
                f"Verification is in progress — you will be notified once the match is confirmed."
            ),
            reference_id=a.id,
            user_id=mp.reported_by,
        )

    db.commit()
    return {"success": True, "message": "Alert verified."}


@router.post("/{alert_id}/reject")
def reject_alert(alert_id: str, db: Session = Depends(get_db), admin: User = Depends(require_admin)):
    """Reject a camera alert — ADMIN-ONLY."""
    a = db.query(CameraAlert).filter(CameraAlert.id == alert_id).first()
    if not a:
        raise HTTPException(status_code=404, detail="Alert not found.")
    a.status = "REJECTED"
    db.commit()
    return {"success": True, "message": "Alert rejected."}
