"""Live camera routes — webcam face detection with real-time matching."""

from __future__ import annotations

import base64
import io
import logging
import tempfile
from datetime import datetime, timezone
from pathlib import Path

from fastapi import APIRouter, Depends, HTTPException, WebSocket, WebSocketDisconnect
from pydantic import BaseModel
from sqlalchemy.orm import Session, joinedload

import cv2
import numpy as np

from app.config import settings
from app.database import SessionLocal, get_db
from app.models.models import LiveDetection, MissingPerson
from app.models.user import User
from app.services.auth_service import get_current_user, require_admin
from app.services.face_service import FaceService, get_face_service
from app.services.matching_service import (
    calculate_age_compatibility,
    calculate_face_similarity,
    calculate_gender_compatibility,
    calculate_overall_score,
)
from app.services.storage_service import get_storage
from app.utils.helpers import safe_filename

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/live-camera", tags=["Live Camera"])


class DetectFrameRequest(BaseModel):
    """Base64-encoded JPEG frame from browser webcam."""
    frame: str  # data:image/jpeg;base64,... or raw base64


@router.post("/detect")
async def detect_frame(
    data: DetectFrameRequest,
    user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    """Accept a base64 frame, detect faces, match against missing persons, store results."""
    # Decode base64 image
    frame_data = data.frame
    if "," in frame_data:
        frame_data = frame_data.split(",", 1)[1]

    try:
        img_bytes = base64.b64decode(frame_data)
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid base64 image data.")

    # Convert to numpy/cv2
    nparr = np.frombuffer(img_bytes, np.uint8)
    img = cv2.imdecode(nparr, cv2.IMREAD_COLOR)
    if img is None:
        raise HTTPException(status_code=400, detail="Could not decode image.")

    # Save frame to temp file for face service
    temp_path = Path(tempfile.gettempdir()) / f"live_{user.id}_{datetime.now(timezone.utc).timestamp():.0f}.jpg"
    cv2.imwrite(str(temp_path), img)

    try:
        fs = get_face_service()
        faces = fs.detect_faces(str(temp_path))

        if not faces:
            # Store no-face detection
            detection = LiveDetection(
                face_detected=False,
                detected_by=user.id,
            )
            db.add(detection)
            db.commit()
            return {
                "face_detected": False,
                "matches": [],
                "detection_id": detection.id,
            }

        # Save snapshot
        snap_filename = safe_filename(f"live_{user.id}.jpg")
        snap_url = get_storage().upload_snapshot(str(temp_path), snap_filename)

        # Generate embedding for the detected face
        embedding = fs.generate_embedding(str(temp_path))
        if embedding is None:
            detection = LiveDetection(
                face_detected=True,
                snapshot_url=snap_url,
                detected_by=user.id,
            )
            db.add(detection)
            db.commit()
            return {"face_detected": True, "matches": [], "detection_id": detection.id}

        # Search against all missing persons
        missing = db.query(MissingPerson).filter(
            MissingPerson.face_embedding.isnot(None),
            MissingPerson.status.in_(["MISSING", "POTENTIAL_MATCH"]),
        ).all()

        matches = []
        best_match = None
        best_score = 0.0

        for mp in missing:
            mp_emb = FaceService.bytes_to_embedding(mp.face_embedding)
            face_sim = calculate_face_similarity(embedding, mp_emb)

            if face_sim < settings.face_match_threshold:
                continue

            age_sc = calculate_age_compatibility(None, mp.age)
            gender_sc = calculate_gender_compatibility(None, mp.gender)
            overall = calculate_overall_score(face_sim, age_sc)

            match_info = {
                "missing_person_id": mp.id,
                "case_id": mp.case_id,
                "name": mp.name,
                "age": mp.age,
                "gender": mp.gender,
                "photo_url": mp.photo_url,
                "status": mp.status,
                "face_similarity": round(face_sim, 4),
                "age_score": round(age_sc, 4),
                "gender_score": round(gender_sc, 4),
                "overall_match_score": round(overall, 4),
            }
            matches.append(match_info)

            if overall > best_score:
                best_score = overall
                best_match = mp

        # Sort by score descending
        matches.sort(key=lambda m: m["overall_match_score"], reverse=True)
        matches = matches[:5]

        # Store detection in DB
        detection = LiveDetection(
            face_detected=True,
            snapshot_url=snap_url,
            matched_missing_person_id=best_match.id if best_match else None,
            face_similarity=matches[0]["face_similarity"] if matches else None,
            age_score=matches[0]["age_score"] if matches else None,
            gender_score=matches[0]["gender_score"] if matches else None,
            overall_match_score=matches[0]["overall_match_score"] if matches else None,
            detected_by=user.id,
        )
        db.add(detection)
        db.commit()
        db.refresh(detection)

        return {
            "face_detected": True,
            "matches": matches,
            "total_candidates": len(matches),
            "detection_id": detection.id,
            "snapshot_url": snap_url,
        }

    finally:
        temp_path.unlink(missing_ok=True)


@router.get("/history")
def detection_history(
    limit: int = 50,
    user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    """Get recent live detection history."""
    detections = (
        db.query(LiveDetection)
        .options(joinedload(LiveDetection.matched_person))
        .order_by(LiveDetection.detected_at.desc())
        .limit(limit)
        .all()
    )
    return [
        {
            "id": d.id,
            "face_detected": d.face_detected,
            "snapshot_url": d.snapshot_url,
            "matched_person": {
                "id": d.matched_person.id,
                "case_id": d.matched_person.case_id,
                "name": d.matched_person.name,
                "photo_url": d.matched_person.photo_url,
            } if d.matched_person else None,
            "face_similarity": d.face_similarity,
            "overall_match_score": d.overall_match_score,
            "detected_at": d.detected_at,
        }
        for d in detections
    ]


# ── WebSocket for real-time detection ─────────────────────────

@router.websocket("/ws")
async def live_camera_ws(websocket: WebSocket):
    """WebSocket endpoint for continuous live camera detection.

    Client sends: {"frame": "base64..."} JSON messages
    Server sends: {"face_detected": bool, "matches": [...]} JSON messages
    """
    await websocket.accept()

    # Simple auth: expect first message to be {"token": "..."}
    try:
        auth_msg = await websocket.receive_json()
        token = auth_msg.get("token", "")
        from app.services.auth_service import decode_access_token
        payload = decode_access_token(token)
        if not payload:
            await websocket.send_json({"error": "Invalid token"})
            await websocket.close()
            return
    except Exception:
        await websocket.close()
        return

    # Same rule as the HTTP /detect endpoint: active admins only.
    _auth_db = SessionLocal()
    try:
        ws_user = _auth_db.query(User).filter(User.id == payload.get("sub"), User.is_active == True).first()
        allowed = ws_user is not None and ws_user.role in ("ADMIN", "SUPER_ADMIN")
    finally:
        _auth_db.close()
    if not allowed:
        await websocket.send_json({"error": "Admin access required"})
        await websocket.close()
        return

    db = SessionLocal()
    try:
        while True:
            data = await websocket.receive_json()
            frame_b64 = data.get("frame", "")
            if "," in frame_b64:
                frame_b64 = frame_b64.split(",", 1)[1]

            try:
                img_bytes = base64.b64decode(frame_b64)
                nparr = np.frombuffer(img_bytes, np.uint8)
                img = cv2.imdecode(nparr, cv2.IMREAD_COLOR)
                if img is None:
                    await websocket.send_json({"error": "Invalid image"})
                    continue

                temp_path = Path(tempfile.gettempdir()) / f"ws_live_{datetime.now(timezone.utc).timestamp():.3f}.jpg"
                cv2.imwrite(str(temp_path), img)

                fs = get_face_service()
                faces = fs.detect_faces(str(temp_path))

                if not faces:
                    await websocket.send_json({"face_detected": False, "matches": []})
                    temp_path.unlink(missing_ok=True)
                    continue

                embedding = fs.generate_embedding(str(temp_path))
                if embedding is None:
                    await websocket.send_json({"face_detected": True, "matches": []})
                    temp_path.unlink(missing_ok=True)
                    continue

                # Search
                missing = db.query(MissingPerson).filter(
                    MissingPerson.face_embedding.isnot(None),
                    MissingPerson.status.in_(["MISSING", "POTENTIAL_MATCH"]),
                ).all()

                matches = []
                for mp in missing:
                    mp_emb = FaceService.bytes_to_embedding(mp.face_embedding)
                    face_sim = calculate_face_similarity(embedding, mp_emb)
                    if face_sim < settings.face_match_threshold:
                        continue
                    age_sc = calculate_age_compatibility(None, mp.age)
                    overall = calculate_overall_score(face_sim, age_sc)
                    matches.append({
                        "missing_person_id": mp.id,
                        "case_id": mp.case_id,
                        "name": mp.name,
                        "photo_url": mp.photo_url,
                        "face_similarity": round(face_sim, 4),
                        "overall_match_score": round(overall, 4),
                    })

                matches.sort(key=lambda m: m["overall_match_score"], reverse=True)
                await websocket.send_json({
                    "face_detected": True,
                    "matches": matches[:3],
                })
                temp_path.unlink(missing_ok=True)

            except Exception as e:
                logger.error(f"WS detection error: {e}")
                await websocket.send_json({"error": str(e)})

    except WebSocketDisconnect:
        pass
    finally:
        db.close()
