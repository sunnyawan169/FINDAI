"""Found person routes — report a found person with photo matching."""

from __future__ import annotations

import tempfile
from pathlib import Path

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from sqlalchemy.orm import Session, joinedload

from app.config import settings
from app.database import get_db
from app.models.models import FoundPerson, Match, MissingPerson, Notification
from app.models.user import User
from app.services.face_service import get_face_service, FaceService
from app.services.matching_service import create_match_from_candidate, search_candidates
from app.services.audit_service import redact_description
from app.services.auth_service import get_current_user
from app.utils.rate_limit import rate_limit
from app.services.storage_service import get_storage
from app.utils.helpers import resize_image, safe_filename, validate_image_file

router = APIRouter(prefix="/api/found", tags=["Found Persons"])


@router.post("", status_code=201)
async def create_found_person(
    age_estimate: int | None = Form(None),
    gender: str | None = Form(None),
    found_location: str | None = Form(None),
    latitude: float | None = Form(None),
    longitude: float | None = Form(None),
    found_time: str | None = Form(None),
    description: str | None = Form(None),
    photo: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user = Depends(get_current_user),
    _rl=Depends(rate_limit("report-found", 30, 3600)),
):
    """Report a found person (login required) — uploads photo, generates embedding, searches for matches."""
    # Validate file
    content = await photo.read()
    err = validate_image_file(photo.content_type, len(content), settings.max_upload_size_mb, settings.allowed_mime_types)
    if err:
        raise HTTPException(status_code=400, detail=err)

    ext = Path(photo.filename or "photo.jpg").suffix.lower() or ".jpg"
    with tempfile.NamedTemporaryFile(suffix=ext, delete=False) as tmp:
        tmp.write(content)
        tmp_path = tmp.name

    try:
        # Detect face (allow found-person images even without perfect face)
        fs = get_face_service()
        faces = fs.detect_faces(tmp_path)
        if len(faces) == 0:
            raise HTTPException(status_code=400, detail="No usable face detected. Please upload a clearer image.")

        resize_image(tmp_path, max_size=800)

        embedding = fs.generate_embedding(tmp_path)
        if embedding is None:
            raise HTTPException(status_code=400, detail="Could not generate face embedding.")

        # Store photo
        filename = safe_filename(photo.filename or "photo.jpg")
        photo_url = get_storage().upload_image(tmp_path, filename)

        # Parse found_time
        ft = None
        if found_time:
            try:
                from datetime import datetime
                ft = datetime.fromisoformat(found_time)
            except Exception:
                ft = None

        # Create found person record
        person = FoundPerson(
            age_estimate=age_estimate,
            gender=gender,
            found_location=found_location,
            latitude=latitude,
            longitude=longitude,
            found_time=ft,
            description=description,
            photo_url=photo_url,
            face_embedding=fs.embedding_to_bytes(embedding),
            status="PENDING",  # becomes MATCHED below only if candidates are found
            reported_by=current_user.id if current_user else None,
        )
        db.add(person)
        db.commit()
        db.refresh(person)

        # Search for candidates
        candidates = search_candidates(
            db=db,
            query_embedding=embedding,
            age=age_estimate,
            gender=gender,
            top_n=5,
        )

        matches = []
        for c in candidates:
            match = create_match_from_candidate(db, c, found_person_id=person.id)
            matches.append({
                "match_id": match.id,
                "missing_person_id": match.missing_person_id,
                "face_similarity": match.face_similarity,
                "age_score": match.age_score,
                "gender_score": match.gender_score,
                "location_score": match.location_score,
                "overall_match_score": match.overall_match_score,
                "status": match.status,
                "missing_person": {
                    "id": c["missing_person"].id,
                    "case_id": c["missing_person"].case_id,
                    "name": c["missing_person"].name,
                    "age": c["missing_person"].age,
                    "gender": c["missing_person"].gender,
                    "photo_url": c["missing_person"].photo_url,
                    "status": c["missing_person"].status,
                    "last_seen_location": c["missing_person"].last_seen_location,
                },
            })

        if matches:
            person.status = "MATCHED"
            db.commit()

            # Build finder (reporter) profile string — shared with admins so they
            # can contact the person who found the individual (phone included).
            if current_user:
                reporter_info = (
                    f"\n\n--- Finder Profile ---\n"
                    f"Name: {current_user.name}\n"
                    f"Email: {current_user.email}\n"
                    f"Phone: {current_user.phone or 'Not provided'}\n"
                    f"Role: {current_user.role}"
                )
            else:
                reporter_info = (
                    "\n\n--- Finder Profile ---\n"
                    "Reported anonymously (not logged in). No contact details available."
                )

            location_info = (
                f"\nFound Location: {found_location or 'Unknown'}"
                + (f"\nCoordinates: {latitude}, {longitude}" if latitude is not None and longitude is not None else "")
            )

            # Notify ALL admin users about this match (finder profile + phone included).
            # The missing-person reporter is intentionally NOT notified here —
            # they are informed only after an admin confirms the match.
            top = matches[0]
            admins = db.query(User).filter(User.role.in_(["ADMIN", "SUPER_ADMIN"]), User.is_active == True).all()
            for admin in admins:
                admin_notif = Notification(
                    user_id=admin.id,
                    type="MATCH",
                    title=f"New Match Alert — {top['missing_person']['name']} ({top['overall_match_score'] * 100:.1f}%)",
                    message=(
                        f"A found person has been matched with missing case {top['missing_person']['case_id']}.\n"
                        f"Match Score: {top['overall_match_score'] * 100:.1f}%\n"
                        f"Face Similarity: {top['face_similarity'] * 100:.1f}%"
                        f"{location_info}"
                        f"{reporter_info}\n\n"
                        f"HUMAN VERIFICATION REQUIRED — open the Verification Center to confirm or reject."
                    ),
                    reference_id=top["match_id"],
                )
                db.add(admin_notif)
            db.commit()

        return {
            "success": True,
            "data": {
                "found_person": {
                    "id": person.id,
                    "age_estimate": person.age_estimate,
                    "gender": person.gender,
                    "found_location": person.found_location,
                    "photo_url": person.photo_url,
                    "status": person.status,
                    "created_at": person.created_at,
                },
                "matches": matches,
                "total_candidates": len(matches),
            },
        }

    finally:
        Path(tmp_path).unlink(missing_ok=True)


@router.get("/my-reports")
def my_found_reports(
    user=Depends(get_current_user),
    skip: int = 0,
    limit: int = 50,
    db: Session = Depends(get_db),
):
    """Get found person reports submitted by the current user."""
    limit = max(1, min(limit, 200))
    persons = (
        db.query(FoundPerson)
        .filter(FoundPerson.reported_by == user.id)
        .order_by(FoundPerson.created_at.desc())
        .offset(skip)
        .limit(limit)
        .all()
    )
    return [
        {
            "id": p.id,
            "age_estimate": p.age_estimate,
            "gender": p.gender,
            "found_location": p.found_location,
            "photo_url": p.photo_url,
            "status": p.status,
            "has_embedding": p.face_embedding is not None,
            "created_at": p.created_at,
        }
        for p in persons
    ]


@router.get("")
def list_found_persons(skip: int = 0, limit: int = 50, db: Session = Depends(get_db), user=Depends(get_current_user)):
    limit = max(1, min(limit, 200))
    persons = db.query(FoundPerson).order_by(FoundPerson.created_at.desc()).offset(skip).limit(limit).all()
    return [
        {
            "id": p.id,
            "age_estimate": p.age_estimate,
            "gender": p.gender,
            "found_location": p.found_location,
            "latitude": p.latitude,
            "longitude": p.longitude,
            "found_time": p.found_time,
            "description": redact_description(p.description, user),
            "photo_url": p.photo_url,
            "status": p.status,
            "has_embedding": p.face_embedding is not None,
            "created_at": p.created_at,
        }
        for p in persons
    ]


@router.get("/{person_id}")
def get_found_person(person_id: str, db: Session = Depends(get_db), user=Depends(get_current_user)):
    person = db.query(FoundPerson).filter(FoundPerson.id == person_id).first()
    if not person:
        raise HTTPException(status_code=404, detail="Found person not found.")
    # Also get matches for this person
    matches = db.query(Match).filter(Match.found_person_id == person_id).all()
    return {
        "id": person.id,
        "age_estimate": person.age_estimate,
        "gender": person.gender,
        "found_location": person.found_location,
        "latitude": person.latitude,
        "longitude": person.longitude,
        "found_time": person.found_time,
        "description": redact_description(person.description, user),
        "photo_url": person.photo_url,
        "status": person.status,
        "has_embedding": person.face_embedding is not None,
        "created_at": person.created_at,
        "matches": [
            {
                "id": m.id,
                "missing_person_id": m.missing_person_id,
                "face_similarity": m.face_similarity,
                "overall_match_score": m.overall_match_score,
                "status": m.status,
            }
            for m in matches
        ],
    }
