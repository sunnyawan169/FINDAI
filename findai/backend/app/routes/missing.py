"""Missing person routes — registration, CRUD, photo upload with face embedding."""

from __future__ import annotations

import tempfile
from pathlib import Path

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from sqlalchemy.orm import Session

from app.config import settings
from app.database import get_db
from app.models.models import CameraAlert, LiveDetection, Match, MissingPerson, VerificationLog
from app.schemas.schemas import MissingPersonResponse, MissingPersonUpdate
from app.services.face_service import get_face_service
from app.services.storage_service import get_storage
from app.services.audit_service import record_audit, redact_description
from app.services.auth_service import get_current_user, require_admin
from app.utils.rate_limit import rate_limit
from app.utils.helpers import generate_case_id, id_lock, resize_image, safe_filename, validate_image_file

router = APIRouter(prefix="/api/missing", tags=["Missing Persons"])


def _mp_to_response(mp: MissingPerson, viewer=None) -> dict:
    return {
        "id": mp.id,
        "case_id": mp.case_id,
        "name": mp.name,
        "age": mp.age,
        "gender": mp.gender,
        "guardian_name": mp.guardian_name,
        "city": mp.city,
        "last_seen_location": mp.last_seen_location,
        "latitude": mp.latitude,
        "longitude": mp.longitude,
        "last_seen_time": mp.last_seen_time,
        "description": redact_description(mp.description, viewer),
        "photo_url": mp.photo_url,
        "status": mp.status,
        "has_embedding": mp.face_embedding is not None,
        "created_at": mp.created_at,
        "updated_at": mp.updated_at,
    }


@router.post("", status_code=201)
async def create_missing_person(
    name: str = Form(...),
    age: int | None = Form(None),
    gender: str | None = Form(None),
    guardian_name: str | None = Form(None),
    guardian_contact: str | None = Form(None),
    city: str | None = Form(None),
    last_seen_location: str | None = Form(None),
    latitude: float | None = Form(None),
    longitude: float | None = Form(None),
    last_seen_time: str | None = Form(None),
    description: str | None = Form(None),
    photo: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user = Depends(get_current_user),
    _rl=Depends(rate_limit("register-missing", 30, 3600)),
):
    """Register a new missing person with photo upload and face embedding (login required)."""
    # Validate file
    content = await photo.read()
    err = validate_image_file(photo.content_type, len(content), settings.max_upload_size_mb, settings.allowed_mime_types)
    if err:
        raise HTTPException(status_code=400, detail=err)

    # Save to temp, validate face, then store
    ext = Path(photo.filename or "photo.jpg").suffix.lower() or ".jpg"
    with tempfile.NamedTemporaryFile(suffix=ext, delete=False) as tmp:
        tmp.write(content)
        tmp_path = tmp.name

    try:
        # Validate face
        fs = get_face_service()
        valid, msg = fs.validate_face(tmp_path)
        if not valid:
            raise HTTPException(status_code=400, detail=msg)

        # Resize image
        resize_image(tmp_path, max_size=800)

        # Generate embedding
        embedding = fs.generate_embedding(tmp_path)
        if embedding is None:
            raise HTTPException(status_code=400, detail="Could not generate face embedding.")

        # Store photo
        filename = safe_filename(photo.filename or "photo.jpg")
        photo_url = get_storage().upload_image(tmp_path, filename)

        # Parse last_seen_time
        lst = None
        if last_seen_time:
            try:
                from datetime import datetime
                lst = datetime.fromisoformat(last_seen_time)
            except Exception:
                lst = None

        # Create record
        person = MissingPerson(
            name=name,
            age=age,
            gender=gender,
            guardian_name=guardian_name,
            guardian_contact=guardian_contact,
            city=city,
            last_seen_location=last_seen_location,
            latitude=latitude,
            longitude=longitude,
            last_seen_time=lst,
            description=description,
            photo_url=photo_url,
            face_embedding=fs.embedding_to_bytes(embedding),
            status="MISSING",
            reported_by=current_user.id if current_user else None,
        )
        with id_lock:
            person.case_id = generate_case_id(db)
            db.add(person)
            db.commit()
        db.refresh(person)

        return {"success": True, "data": _mp_to_response(person, current_user)}

    finally:
        Path(tmp_path).unlink(missing_ok=True)


@router.get("/my-reports")
def my_reports(
    user = Depends(get_current_user),
    skip: int = 0,
    limit: int = 50,
    db: Session = Depends(get_db),
):
    """Get missing person reports submitted by the current user."""
    limit = max(1, min(limit, 200))
    persons = (
        db.query(MissingPerson)
        .filter(MissingPerson.reported_by == user.id)
        .order_by(MissingPerson.created_at.desc())
        .offset(skip)
        .limit(limit)
        .all()
    )
    return [_mp_to_response(p, user) for p in persons]


@router.get("")
def list_missing_persons(
    status: str | None = None,
    skip: int = 0,
    limit: int = 50,
    db: Session = Depends(get_db),
    user=Depends(get_current_user),
):
    limit = max(1, min(limit, 200))
    q = db.query(MissingPerson)
    if status:
        q = q.filter(MissingPerson.status == status.upper())
    persons = q.order_by(MissingPerson.created_at.desc()).offset(skip).limit(limit).all()
    return [_mp_to_response(p, user) for p in persons]


@router.get("/{person_id}")
def get_missing_person(person_id: str, db: Session = Depends(get_db), user=Depends(get_current_user)):
    person = db.query(MissingPerson).filter(MissingPerson.id == person_id).first()
    if not person:
        raise HTTPException(status_code=404, detail="Missing person not found.")
    return _mp_to_response(person, user)


@router.put("/{person_id}")
def update_missing_person(
    person_id: str,
    data: MissingPersonUpdate,
    db: Session = Depends(get_db),
    admin=Depends(require_admin),
):
    person = db.query(MissingPerson).filter(MissingPerson.id == person_id).first()
    if not person:
        raise HTTPException(status_code=404, detail="Missing person not found.")

    update_data = data.model_dump(exclude_unset=True)
    changes = {}
    for key, value in update_data.items():
        old = getattr(person, key)
        if old != value:
            changes[key] = {"from": old, "to": value}
        setattr(person, key, value)
    if changes:
        record_audit(db, admin, "MISSING_UPDATE", "missing_person", person.id,
                     {"case_id": person.case_id, "changes": changes})
    db.commit()
    db.refresh(person)
    return {"success": True, "data": _mp_to_response(person, admin)}


@router.delete("/{person_id}")
def delete_missing_person(person_id: str, db: Session = Depends(get_db), admin=Depends(require_admin)):
    person = db.query(MissingPerson).filter(MissingPerson.id == person_id).first()
    if not person:
        raise HTTPException(status_code=404, detail="Missing person not found.")

    # Remove dependent rows first. Match.missing_person_id and
    # CameraAlert.missing_person_id are NOT NULL foreign keys and cannot be
    # orphaned, and each Match may own VerificationLogs (match_id NOT NULL).
    match_ids = [m.id for m in db.query(Match).filter(Match.missing_person_id == person_id).all()]
    if match_ids:
        db.query(VerificationLog).filter(VerificationLog.match_id.in_(match_ids)).delete(synchronize_session=False)
        db.query(Match).filter(Match.id.in_(match_ids)).delete(synchronize_session=False)
    db.query(CameraAlert).filter(CameraAlert.missing_person_id == person_id).delete(synchronize_session=False)
    # LiveDetection.matched_missing_person_id is nullable — clear the dangling link.
    db.query(LiveDetection).filter(LiveDetection.matched_missing_person_id == person_id).update(
        {"matched_missing_person_id": None}, synchronize_session=False
    )

    record_audit(db, admin, "MISSING_DELETE", "missing_person", person.id,
                 {"case_id": person.case_id, "name": person.name, "status": person.status})
    db.delete(person)
    db.commit()
    return {"success": True, "message": f"Case {person.case_id} deleted."}
