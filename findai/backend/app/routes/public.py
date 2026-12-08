"""Public complaint routes — file and track complaints WITHOUT an account.

Citizens (government / local persons) identify themselves with CNIC + phone,
exactly like the NAVTTC TMS complaint portal. Every complaint gets a tracking
ID that can be used (together with CNIC + phone) to check its status.
"""

from __future__ import annotations

import base64
import re
import secrets
import tempfile
from datetime import datetime
from pathlib import Path

import cv2
import numpy as np
from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.config import settings
from app.database import get_db
from app.models.models import FoundPerson, Match, MissingPerson, Notification
from app.models.user import User
from app.services.auth_service import hash_password
from app.services.face_service import get_face_service
from app.services.matching_service import create_match_from_candidate, search_candidates
from app.services.storage_service import get_storage
from app.utils.rate_limit import rate_limit
from app.utils.helpers import (
    generate_case_id,
    generate_tracking_id,
    id_lock,
    resize_image,
    safe_filename,
    validate_image_file,
)

router = APIRouter(prefix="/api/public", tags=["Public Complaints"])

CNIC_RE = re.compile(r"^\d{13}$")          # 13 digits, no dashes
PHONE_RE = re.compile(r"^3\d{9}$")         # 10 digits, e.g. 3XX XXXXXXX


def _validate_citizen(cnic: str, phone: str) -> None:
    if not CNIC_RE.match(cnic or ""):
        raise HTTPException(status_code=400, detail="CNIC must be exactly 13 digits without dashes or spaces.")
    if not PHONE_RE.match(phone or ""):
        raise HTTPException(status_code=400, detail="Phone must be a 10-digit mobile number like 3XXXXXXXXX.")


def _citizen_profile(name: str, cnic: str, phone: str, email: str | None) -> str:
    return (
        f"\n\n--- Complainant Profile (Public) ---\n"
        f"Name: {name}\n"
        f"CNIC: {cnic}\n"
        f"Phone: +92{phone}\n"
        f"Email: {email or 'Not provided'}"
    )


def _parse_dt(value: str | None):
    if not value:
        return None
    try:
        return datetime.fromisoformat(value)
    except Exception:
        return None


CITIZEN_EMAIL_DOMAIN = "citizen.findai"


def _upsert_citizen_user(
    db: Session,
    name: str,
    cnic: str,
    phone: str,
    email: str | None,
    father_name: str | None = None,
) -> User:
    """Create or refresh a CITIZEN user record for a public complainant.

    Citizens never sign in — each complaint is authenticated with CNIC + phone —
    so the account is stored with role CITIZEN (no staff access) and an unusable
    random password hash. This makes every public complainant visible to the
    super admin under User Management, keyed by their CNIC.
    """
    phone_full = f"+92{phone}"
    provided_email = (email or "").strip().lower()

    citizen = db.query(User).filter(User.cnic == cnic, User.role == "CITIZEN").first()
    if citizen:
        if name and name.strip():
            citizen.name = name.strip()
        citizen.phone = phone_full
        if provided_email:
            clash = db.query(User).filter(User.email == provided_email, User.id != citizen.id).first()
            if not clash:
                citizen.email = provided_email
        return citizen

    final_email = f"{cnic}@{CITIZEN_EMAIL_DOMAIN}"
    if provided_email and not db.query(User).filter(User.email == provided_email).first():
        final_email = provided_email
    if db.query(User).filter(User.email == final_email).first():
        final_email = f"{cnic}-{secrets.token_hex(3)}@{CITIZEN_EMAIL_DOMAIN}"

    citizen = User(
        email=final_email,
        name=(name or "Citizen").strip() or "Citizen",
        password_hash=hash_password(secrets.token_urlsafe(32)),  # unusable — citizens cannot sign in
        role="CITIZEN",
        approval_status="APPROVED",
        cnic=cnic,
        phone=phone_full,
        bio="Public citizen complainant (files with CNIC + phone; no sign-in)."
        + (f" s/o {father_name}" if father_name else ""),
        is_active=True,
    )
    db.add(citizen)
    return citizen


def _notify_admins(db: Session, *, type: str, title: str, message: str, reference_id: str | None = None) -> int:
    """Create an in-app notification for every ADMIN / SUPER_ADMIN.

    Used to alert the admin team the moment a citizen files a public complaint.
    Returns the number of admins notified.
    """
    admins = db.query(User).filter(User.role.in_(["ADMIN", "SUPER_ADMIN"])).all()
    for admin in admins:
        db.add(Notification(
            user_id=admin.id,
            type=type,
            title=title,
            message=message,
            reference_id=reference_id,
        ))
    db.commit()
    return len(admins)


@router.post("/missing", status_code=201)
async def file_missing_complaint(
    cnic: str = Form(...),
    phone: str = Form(...),
    complainant_name: str = Form(...),
    father_name: str | None = Form(None),
    complainant_email: str | None = Form(None),
    name: str = Form(...),
    age: int | None = Form(None),
    gender: str | None = Form(None),
    city: str | None = Form(None),
    last_seen_location: str | None = Form(None),
    latitude: float | None = Form(None),
    longitude: float | None = Form(None),
    last_seen_time: str | None = Form(None),
    description: str | None = Form(None),
    photo: UploadFile = File(...),
    db: Session = Depends(get_db),
    _rl=Depends(rate_limit("public-missing", 20, 3600)),
):
    """File a missing-person complaint without an account (CNIC + phone identity)."""
    _validate_citizen(cnic, phone)

    content = await photo.read()
    err = validate_image_file(photo.content_type, len(content), settings.max_upload_size_mb, settings.allowed_mime_types)
    if err:
        raise HTTPException(status_code=400, detail=err)

    ext = Path(photo.filename or "photo.jpg").suffix.lower() or ".jpg"
    with tempfile.NamedTemporaryFile(suffix=ext, delete=False) as tmp:
        tmp.write(content)
        tmp_path = tmp.name

    try:
        fs = get_face_service()
        valid, msg = fs.validate_face(tmp_path)
        if not valid:
            raise HTTPException(status_code=400, detail=msg)
        resize_image(tmp_path, max_size=800)
        embedding = fs.generate_embedding(tmp_path)
        if embedding is None:
            raise HTTPException(status_code=400, detail="Could not generate face embedding.")
        photo_url = get_storage().upload_image(tmp_path, safe_filename(photo.filename or "photo.jpg"))

        citizen = _upsert_citizen_user(db, complainant_name, cnic, phone, complainant_email, father_name)
        db.flush()  # populate citizen.id so the report can be linked to it

        person = MissingPerson(
            name=name,
            age=age,
            gender=gender,
            guardian_name=father_name,
            guardian_contact=f"+92{phone}",
            city=city,
            last_seen_location=last_seen_location,
            latitude=latitude,
            longitude=longitude,
            last_seen_time=_parse_dt(last_seen_time),
            description=description,
            photo_url=photo_url,
            face_embedding=fs.embedding_to_bytes(embedding),
            status="MISSING",
            reported_by=citizen.id,
            tracking_id=generate_tracking_id(db, "MIS"),
            cnic=cnic,
            complainant_name=complainant_name,
            complainant_father_name=father_name,
            complainant_phone=f"+92{phone}",
            complainant_email=complainant_email,
            source="PUBLIC",
        )
        with id_lock:
            person.case_id = generate_case_id(db)
            db.add(person)
            db.commit()
        db.refresh(person)

        # Alert every admin that a citizen filed a new missing-person complaint.
        _notify_admins(
            db,
            type="CASE",
            title=f"New missing-person complaint — {person.tracking_id}",
            message=(
                f"{person.name} — last seen {person.city or person.last_seen_location or 'Pakistan'}.\n"
                f"Filed by citizen {complainant_name} (CNIC {cnic}, +92{phone}).\n"
                f"Case {person.case_id}. Review in Missing Persons."
            ),
            reference_id=person.id,
        )

        return {
            "success": True,
            "data": {
                "tracking_id": person.tracking_id,
                "case_id": person.case_id,
                "name": person.name,
                "status": person.status,
                "created_at": person.created_at,
            },
        }
    finally:
        Path(tmp_path).unlink(missing_ok=True)


@router.post("/found", status_code=201)
async def file_found_complaint(
    cnic: str = Form(...),
    phone: str = Form(...),
    complainant_name: str = Form(...),
    father_name: str | None = Form(None),
    complainant_email: str | None = Form(None),
    age_estimate: int | None = Form(None),
    gender: str | None = Form(None),
    found_location: str | None = Form(None),
    latitude: float | None = Form(None),
    longitude: float | None = Form(None),
    found_time: str | None = Form(None),
    description: str | None = Form(None),
    photo: UploadFile = File(...),
    db: Session = Depends(get_db),
    _rl=Depends(rate_limit("public-found", 30, 3600)),
):
    """File a found-person complaint without an account — runs face matching."""
    _validate_citizen(cnic, phone)

    content = await photo.read()
    err = validate_image_file(photo.content_type, len(content), settings.max_upload_size_mb, settings.allowed_mime_types)
    if err:
        raise HTTPException(status_code=400, detail=err)

    ext = Path(photo.filename or "photo.jpg").suffix.lower() or ".jpg"
    with tempfile.NamedTemporaryFile(suffix=ext, delete=False) as tmp:
        tmp.write(content)
        tmp_path = tmp.name

    try:
        fs = get_face_service()
        faces = fs.detect_faces(tmp_path)
        if len(faces) == 0:
            raise HTTPException(status_code=400, detail="No usable face detected. Please upload a clearer image.")
        resize_image(tmp_path, max_size=800)
        embedding = fs.generate_embedding(tmp_path)
        if embedding is None:
            raise HTTPException(status_code=400, detail="Could not generate face embedding.")
        photo_url = get_storage().upload_image(tmp_path, safe_filename(photo.filename or "photo.jpg"))

        citizen = _upsert_citizen_user(db, complainant_name, cnic, phone, complainant_email, father_name)
        db.flush()  # populate citizen.id so the report can be linked to it

        person = FoundPerson(
            age_estimate=age_estimate,
            gender=gender,
            found_location=found_location,
            latitude=latitude,
            longitude=longitude,
            found_time=_parse_dt(found_time),
            description=description,
            photo_url=photo_url,
            face_embedding=fs.embedding_to_bytes(embedding),
            status="PENDING",
            reported_by=citizen.id,
            tracking_id=generate_tracking_id(db, "FND"),
            cnic=cnic,
            complainant_name=complainant_name,
            complainant_father_name=father_name,
            complainant_phone=f"+92{phone}",
            complainant_email=complainant_email,
            source="PUBLIC",
        )
        db.add(person)
        db.commit()
        db.refresh(person)

        # Alert every admin that a citizen filed a new found-person report.
        _notify_admins(
            db,
            type="CASE",
            title=f"New found-person report — {person.tracking_id}",
            message=(
                f"Found in {person.found_location or 'Pakistan'}.\n"
                f"Filed by citizen {complainant_name} (CNIC {cnic}, +92{phone}).\n"
                f"Review in Found Persons / Verification Center."
            ),
            reference_id=person.id,
        )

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
                "overall_match_score": match.overall_match_score,
                "face_similarity": match.face_similarity,
                "status": match.status,
                "missing_person": {
                    "case_id": c["missing_person"].case_id,
                    "name": c["missing_person"].name,
                },
            })

        if matches:
            person.status = "MATCHED"
            db.commit()

            # Admins (incl. super admin) get the complainant's CNIC + phone so they
            # can contact the person who found the individual.
            top = matches[0]
            reporter_info = _citizen_profile(complainant_name, cnic, phone, complainant_email)
            location_info = (
                f"\nFound Location: {found_location or 'Unknown'}"
                + (f"\nCoordinates: {latitude}, {longitude}" if latitude is not None and longitude is not None else "")
            )
            admins = db.query(User).filter(User.role.in_(["ADMIN", "SUPER_ADMIN"])).all()
            for admin in admins:
                db.add(Notification(
                    user_id=admin.id,
                    type="MATCH",
                    title=f"New Match Alert — {top['missing_person']['name']} ({top['overall_match_score'] * 100:.1f}%)",
                    message=(
                        f"A PUBLIC found-person complaint matched missing case {top['missing_person']['case_id']}.\n"
                        f"Match Score: {top['overall_match_score'] * 100:.1f}%\n"
                        f"Face Similarity: {top['face_similarity'] * 100:.1f}%"
                        f"{location_info}"
                        f"{reporter_info}\n\n"
                        f"HUMAN VERIFICATION REQUIRED — open the Verification Center to confirm or reject."
                    ),
                    reference_id=top["match_id"],
                ))
            db.commit()

        return {
            "success": True,
            "data": {
                "tracking_id": person.tracking_id,
                "status": person.status,
                "matches": matches,
                "total_candidates": len(matches),
                "created_at": person.created_at,
            },
        }
    finally:
        Path(tmp_path).unlink(missing_ok=True)


class LiveScanRequest(BaseModel):
    """Base64 JPEG webcam frame from the public found-person form."""
    frame: str  # data:image/jpeg;base64,... or raw base64


@router.post("/live-scan")
def live_scan(data: LiveScanRequest, db: Session = Depends(get_db), _rl=Depends(rate_limit("public-live-scan", 40, 60))):
    """Live-camera scan for the citizen found-person form (read-only).

    The citizen points their webcam at the found person and frames are matched
    against missing persons in real time, so a hit can be confirmed before
    filing. Nothing is persisted here — the Match row is created only when the
    found report itself is submitted.
    """
    frame_data = data.frame.split(",", 1)[1] if "," in data.frame else data.frame
    try:
        img_bytes = base64.b64decode(frame_data)
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid base64 image data.")
    nparr = np.frombuffer(img_bytes, np.uint8)
    img = cv2.imdecode(nparr, cv2.IMREAD_COLOR)
    if img is None:
        raise HTTPException(status_code=400, detail="Could not decode image.")

    with tempfile.NamedTemporaryFile(suffix=".jpg", delete=False) as tmp:
        tmp.write(img_bytes)
        tmp_path = tmp.name
    try:
        fs = get_face_service()
        faces = fs.detect_faces(tmp_path)
        if not faces:
            return {"success": True, "face_detected": False, "candidates": []}
        embedding = fs.generate_embedding(tmp_path)
        if embedding is None:
            return {"success": True, "face_detected": True, "candidates": []}
        # Public + anonymous: only reveal the single best candidate, and only when
        # the face match is strong, so the endpoint cannot be used to browse cases.
        candidates = search_candidates(
            db, embedding, top_n=1,
            threshold=max(settings.face_match_threshold, settings.public_scan_min_similarity),
        )
        return {
            "success": True,
            "face_detected": True,
            "candidates": [
                {
                    "missing_person_id": c["missing_person"].id,
                    "case_id": c["missing_person"].case_id,
                    "name": c["missing_person"].name,
                    "age": c["missing_person"].age,
                    "gender": c["missing_person"].gender,
                    "photo_url": c["missing_person"].photo_url,
                    "face_similarity": c["face_similarity"],
                    "age_score": c["age_score"],
                    "overall_match_score": c["overall_match_score"],
                }
                for c in candidates
            ],
        }
    finally:
        Path(tmp_path).unlink(missing_ok=True)


@router.get("/citizen-suggest")
def suggest_citizen(
    cnic: str = "",
    limit: int = 1,
    db: Session = Depends(get_db),
    _rl=Depends(rate_limit("citizen-suggest", 20, 600)),
):
    """Autofill for a returning complainant.

    Privacy: only an EXACT 13-digit CNIC is looked up (no prefix search, so records
    cannot be enumerated), the lookup is rate-limited, and only name / father name
    are returned — phone and email are never sent back; the citizen re-enters them.
    """
    exact = (cnic or "").strip()
    if not CNIC_RE.match(exact):
        return {"success": True, "suggestions": []}
    citizens = (
        db.query(User)
        .filter(User.role == "CITIZEN", User.cnic == exact)
        .limit(1)
        .all()
    )
    suggestions = []
    for c in citizens:
        father = ""
        if c.bio and " s/o " in c.bio:
            father = c.bio.split(" s/o ", 1)[1].strip()
        suggestions.append({
            "cnic": c.cnic,
            "name": c.name or "",
            "father_name": father,
            "phone": "",   # never disclosed
            "email": "",   # never disclosed
        })
    return {"success": True, "suggestions": suggestions}


class TrackRequest(BaseModel):
    tracking_id: str | None = None
    cnic: str | None = None
    phone: str | None = None


@router.post("/track")
def track_complaint(data: TrackRequest, db: Session = Depends(get_db), _rl=Depends(rate_limit("track", 30, 600))):
    """Track complaints by tracking ID, or by CNIC + phone (no account needed)."""
    tracking_id = (data.tracking_id or "").strip().upper()
    cnic = (data.cnic or "").strip()
    phone = (data.phone or "").strip()

    if tracking_id:
        mp_q = db.query(MissingPerson).filter(MissingPerson.tracking_id == tracking_id)
        fp_q = db.query(FoundPerson).filter(FoundPerson.tracking_id == tracking_id)
    elif cnic and phone:
        phone_norm = phone if phone.startswith("+92") else f"+92{phone}"
        mp_q = db.query(MissingPerson).filter(MissingPerson.cnic == cnic, MissingPerson.complainant_phone == phone_norm)
        fp_q = db.query(FoundPerson).filter(FoundPerson.cnic == cnic, FoundPerson.complainant_phone == phone_norm)
    else:
        # CNIC alone is not enough — it is not a secret. Require CNIC + phone.
        raise HTTPException(status_code=400, detail="Provide a tracking ID, or your CNIC together with your phone number.")

    results = []
    for mp in mp_q.order_by(MissingPerson.created_at.desc()).limit(100).all():
        results.append({
            "type": "MISSING PERSON",
            "tracking_id": mp.tracking_id,
            "case_id": mp.case_id,
            "person_name": mp.name,
            "location": mp.last_seen_location,
            "status": mp.status,
            "filed_at": mp.created_at,
            "updated_at": mp.updated_at,
        })
    for fp in fp_q.order_by(FoundPerson.created_at.desc()).limit(100).all():
        match_count = db.query(Match).filter(Match.found_person_id == fp.id).count()
        results.append({
            "type": "FOUND PERSON",
            "tracking_id": fp.tracking_id,
            "case_id": None,
            "person_name": None,
            "location": fp.found_location,
            "status": fp.status,
            "match_count": match_count,
            "filed_at": fp.created_at,
            "updated_at": fp.created_at,
        })

    return {"success": True, "count": len(results), "complaints": results}
