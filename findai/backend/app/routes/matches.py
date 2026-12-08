"""Match and verification routes."""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session, joinedload

from app.database import get_db
from app.models.models import Match, MissingPerson, VerificationLog
from app.models.user import User
from app.services.auth_service import require_admin
from app.schemas.schemas import VerificationRequest
from app.services.notification_service import create_notification

router = APIRouter(prefix="/api/matches", tags=["Matches"])


def _match_to_dict(m: Match) -> dict:
    result = {
        "id": m.id,
        "missing_person_id": m.missing_person_id,
        "found_person_id": m.found_person_id,
        "camera_id": m.camera_id,
        "face_similarity": m.face_similarity,
        "age_score": m.age_score,
        "gender_score": m.gender_score,
        "location_score": m.location_score,
        "overall_match_score": m.overall_match_score,
        "status": m.status,
        "created_at": m.created_at,
    }
    if m.missing_person:
        result["missing_person"] = {
            "id": m.missing_person.id,
            "case_id": m.missing_person.case_id,
            "name": m.missing_person.name,
            "age": m.missing_person.age,
            "gender": m.missing_person.gender,
            "photo_url": m.missing_person.photo_url,
            "status": m.missing_person.status,
            "last_seen_location": m.missing_person.last_seen_location,
        }
    if m.found_person:
        result["found_person"] = {
            "id": m.found_person.id,
            "age_estimate": m.found_person.age_estimate,
            "gender": m.found_person.gender,
            "photo_url": m.found_person.photo_url,
            "found_location": m.found_person.found_location,
        }
    if m.camera:
        result["camera"] = {
            "id": m.camera.id,
            "camera_name": m.camera.camera_name,
            "location": m.camera.location,
        }
    return result


@router.get("")
def list_matches(
    status: str | None = None,
    skip: int = 0,
    limit: int = 50,
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin),
):
    limit = max(1, min(limit, 200))
    q = db.query(Match).options(
        joinedload(Match.missing_person),
        joinedload(Match.found_person),
        joinedload(Match.camera),
    )
    if status:
        q = q.filter(Match.status == status.upper())
    matches = q.order_by(Match.created_at.desc()).offset(skip).limit(limit).all()
    return [_match_to_dict(m) for m in matches]


@router.get("/{match_id}")
def get_match(match_id: str, db: Session = Depends(get_db), admin: User = Depends(require_admin)):
    m = db.query(Match).options(
        joinedload(Match.missing_person),
        joinedload(Match.found_person),
        joinedload(Match.camera),
    ).filter(Match.id == match_id).first()
    if not m:
        raise HTTPException(status_code=404, detail="Match not found.")

    result = _match_to_dict(m)
    # Include verification history
    logs = db.query(VerificationLog).filter(VerificationLog.match_id == match_id).order_by(VerificationLog.timestamp.desc()).all()
    result["verification_logs"] = [
        {"id": l.id, "action": l.action, "verified_by": l.verified_by, "notes": l.notes, "timestamp": l.timestamp}
        for l in logs
    ]
    return result


@router.post("/{match_id}/verify")
def verify_match(
    match_id: str,
    data: VerificationRequest,
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin),
):
    """Verify a match — ADMIN-ONLY human-in-the-loop confirmation.

    Reporters must never verify their own matches, so this action is restricted
    to administrators. On confirmation the missing case is marked RESOLVED and
    notifications are sent to the user who registered the missing-person
    complaint (including the finder's contact details) and to the user who
    reported the found person.
    """
    m = db.query(Match).filter(Match.id == match_id).first()
    if not m:
        raise HTTPException(status_code=404, detail="Match not found.")
    if m.status in ("VERIFIED", "REJECTED"):
        raise HTTPException(status_code=400, detail=f"Match already {m.status.lower()}.")

    m.status = "VERIFIED"

    # Update missing person status — confirmed found
    mp = db.query(MissingPerson).filter(MissingPerson.id == m.missing_person_id).first()
    if mp and mp.status not in ("VERIFIED", "RESOLVED"):
        mp.status = "RESOLVED"

    fp = m.found_person
    if fp and fp.status not in ("VERIFIED", "RESOLVED"):
        fp.status = "RESOLVED"

    # Create verification log — the acting admin's identity is taken from the
    # authenticated session, never from the request body
    log = VerificationLog(
        match_id=match_id,
        action="VERIFIED",
        verified_by=admin.id,
        notes=data.notes,
    )
    db.add(log)

    # Finder contact block — shared with the family so they can coordinate
    finder = fp.reporter if fp else None
    if finder:
        finder_info = (
            f"\n\n--- Person Who Reported Finding Them ---\n"
            f"Name: {finder.name}\n"
            f"Phone: {finder.phone or 'Not provided'}\n"
            f"Email: {finder.email}"
        )
    else:
        finder_info = (
            "\n\n--- Person Who Reported Finding Them ---\n"
            "Reported anonymously or via camera. Contact the platform admin for coordination."
        )
    found_where = f"\nFound at: {fp.found_location or 'location on record'}" if fp else ""

    # Notify the user who registered the missing-person complaint
    if mp and mp.reported_by:
        create_notification(
            db,
            type="VERIFICATION",
            title=f"Good News — {mp.name} ({mp.case_id}) Found & Confirmed",
            message=(
                f"An administrator has confirmed a match for your missing person case "
                f"{mp.case_id} ({mp.name}).\n"
                f"Confirmed by: {admin.name or admin.email}\n"
                + (f"Notes: {data.notes}\n" if data.notes else "")
                + found_where
                + finder_info
                + "\n\nPlease coordinate with the finder and the platform admin. "
                  "Thank you for using FindAI."
            ),
            reference_id=match_id,
            user_id=mp.reported_by,
        )

    # Notify the finder that their report led to a confirmed reunion
    if fp and fp.reported_by and fp.reported_by != (mp.reported_by if mp else None):
        create_notification(
            db,
            type="VERIFICATION",
            title="Your Found-Person Report Was Confirmed",
            message=(
                f"Your found-person report has been confirmed by an administrator as a match for "
                f"missing case {mp.case_id} ({mp.name}).\n"
                f"The family has been notified with your contact details. "
                f"Thank you for helping reunite a family."
            ),
            reference_id=match_id,
            user_id=fp.reported_by,
        )

    db.commit()
    db.refresh(m)
    return {"success": True, "message": "Match verified successfully.", "data": {"match_id": match_id, "status": m.status}}


@router.post("/{match_id}/reject")
def reject_match(
    match_id: str,
    data: VerificationRequest,
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin),
):
    """Reject a match (ADMIN-ONLY) — the missing-person reporter is informed the search continues."""
    m = db.query(Match).filter(Match.id == match_id).first()
    if not m:
        raise HTTPException(status_code=404, detail="Match not found.")
    if m.status in ("VERIFIED", "REJECTED"):
        raise HTTPException(status_code=400, detail=f"Match already {m.status.lower()}.")

    m.status = "REJECTED"

    log = VerificationLog(
        match_id=match_id,
        action="REJECTED",
        verified_by=admin.id,
        notes=data.notes,
    )
    db.add(log)

    mp = db.query(MissingPerson).filter(MissingPerson.id == m.missing_person_id).first()
    if mp and mp.reported_by:
        create_notification(
            db,
            type="VERIFICATION",
            title=f"Update on {mp.name} ({mp.case_id})",
            message=(
                f"A potential match for your missing person case {mp.case_id} ({mp.name}) was "
                f"reviewed and rejected by {admin.name or admin.email}. "
                f"The search continues — your case remains active."
            ),
            reference_id=match_id,
            user_id=mp.reported_by,
        )

    db.commit()
    db.refresh(m)
    return {"success": True, "message": "Match rejected.", "data": {"match_id": match_id, "status": m.status}}
